import "dotenv/config";

import { createServer } from "node:http";

import express from "express";
import cors from "cors";
import { Server } from "socket.io";

import { authRouter } from "./routes/auth.routes.js";
import { testDatabaseConnection, pool } from "./config/database.js";
import { projectRouter } from "./routes/project.routes.js";
import { surfaceRouter } from "./routes/surface.routes.js";
import { object3DRouter } from "./routes/object-3d.routes.js";
import { mediaRouter } from "./routes/media.routes.js";
import { sessionRouter } from "./routes/session.routes.js";
import { pairingRouter } from "./routes/pairing.routes.js";
import { playerMediaRouter } from "./routes/player-media.routes.js";
import { authenticateSocket } from "./middleware/socket-auth.middleware.js";

import {
  getSessionRoom,
  quadSchema,
  SERVER_SOCKET_EVENTS,
  CLIENT_SOCKET_EVENTS,
  type SurfaceUpdatePayload,
  type ProjectionModeUpdatePayload,
  type ProjectionModeUpdatedPayload,
  type SocketAck,
  type SocketOperationAccepted,
  DEFAULT_PROJECTION_CAMERA_3D,
  transform3DSchema,
  type Object3DTransformPayload
} from "@projection/shared";

import {
  getProjectionMode,
  setProjectionMode
} from "./services/projection-mode.service.js";
import {
  initializeMediaStorage
} from "./services/media.service.js";
import { synchronizePlayerPresence } from "./services/player-presence.service.js";
import { resetPlayerConnections } from "./repositories/session.repository.js";
import { getSessionById } from "./repositories/session.repository.js";
import { getSurfaceById } from "./repositories/surface.repository.js";

import { getProjectById } from "./repositories/project.repository.js";
import { getSurfacesByProject } from "./repositories/surface.repository.js";
import { getMediaByProject } from "./repositories/media.repository.js";


import {
  getObjects3DByProject,
  object3DBelongsToProject
} from "./repositories/object-3d.repository.js";


import {
  TransformSequenceTracker
} from "./services/transform-sequence.service.js";


const app = express();
const PORT = Number(process.env.PORT ?? 3000);

const httpServer = createServer(
  {
    requestTimeout: 30 * 60 * 1000,
    headersTimeout: 60 * 1000
  },
  app
);

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.set("io", io);

io.use(authenticateSocket);

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "projection-server"
  });
});

app.use("/api/auth", authRouter);
app.use("/api/sessions/pairing", pairingRouter);
app.use("/api/projects", projectRouter);
app.use("/api/sessions", sessionRouter);
app.use("/api/player", playerMediaRouter);
app.use("/api", surfaceRouter);
app.use("/api", object3DRouter);
app.use("/api", mediaRouter);


io.on("connection", async (socket) => {
  const { role, sessionId } = socket.data;

  if (
    (role !== "controller" && role !== "player") ||
    typeof sessionId !== "string"
  ) {
    socket.disconnect(true);
    return;
  }

  const room = getSessionRoom(sessionId);

  // Control independiente de secuencias
  // para esta conexión Socket.IO.
  const transformSequences =
    new TransformSequenceTracker();

  // Invalidar las operaciones pendientes cuando
  // la conexión deja de estar activa.
  socket.once("disconnect", () => {
    transformSequences.close();
  });

  try {
    await socket.join(room);

socket.on(
  CLIENT_SOCKET_EVENTS.PROJECTION_MODE_UPDATE,
  async (
    payload: ProjectionModeUpdatePayload,
    callback: (
      response: SocketAck<ProjectionModeUpdatedPayload>
    ) => void
  ) => {
    if (typeof callback !== "function") {
      return;
    }

    const reject = (
      code: string,
      message: string
    ): void => {
      callback({
        ok: false,
        error: { code, message }
      });
    };

    if (socket.data.role !== "controller") {
      reject(
        "FORBIDDEN",
        "Only controllers can change projection mode"
      );
      return;
    }

    if (
      !payload ||
      typeof payload !== "object" ||
      payload.sessionId !== sessionId ||
      (
        payload.mode !== "calibration" &&
        payload.mode !== "projection"
      )
    ) {
      reject(
        "INVALID_PAYLOAD",
        "Invalid projection mode payload"
      );
      return;
    }

    try {
      const session = await getSessionById(sessionId);

      if (!session || session.status === "ended") {
        reject(
          "SESSION_NOT_FOUND",
          "Session is not active"
        );
        return;
      }

      setProjectionMode(sessionId, payload.mode);

      const response: ProjectionModeUpdatedPayload = {
        sessionId,
        mode: payload.mode
      };

      io.to(room).emit(
        SERVER_SOCKET_EVENTS.PROJECTION_MODE_UPDATED,
        response
      );

      callback({
        ok: true,
        data: response
      });

      console.log(
        `[Socket.IO] Projection mode changed: ${sessionId} -> ${payload.mode}`
      );
    } catch (error) {
      console.error(
        "[Socket.IO] Projection mode update failed:",
        error
      );

      reject(
        "INTERNAL_ERROR",
        "Unable to change projection mode"
      );
    }
  }
);

socket.emit(
  SERVER_SOCKET_EVENTS.PROJECTION_MODE_UPDATED,
  {
    sessionId,
    mode: getProjectionMode(sessionId)
  }
);


    socket.on("session:test-message", (payload: unknown) => {
      if (socket.data.role !== "controller") {
        socket.emit("session:test-error", {
          error: "FORBIDDEN"
        });
        return;
      }

      if (
        typeof payload !== "object" ||
        payload === null ||
        !("message" in payload) ||
        typeof payload.message !== "string" ||
        payload.message.length > 200
      ) {
        socket.emit("session:test-error", {
          error: "INVALID_PAYLOAD"
        });
        return;
      }

      socket.to(room).emit("session:test-message", {
        message: payload.message
      });
    });
    /**
     * Sincronización temporal de transformaciones 3D.
     *
     * Valida la sesión, el controlador y la pertenencia
     * del objeto antes de transmitir la transformación.
     *
     * No realiza escrituras en MariaDB.
     */
    /**
     * Sincronización temporal de transformaciones 3D.
     *
     * Valida la sesión, el controlador y la pertenencia
     * del objeto antes de transmitir la transformación.
     *
     * Controla el orden de las operaciones asíncronas
     * para evitar la aplicación de valores obsoletos.
     *
     * No realiza escrituras en MariaDB.
     */
    socket.on(
      CLIENT_SOCKET_EVENTS.OBJECT_3D_TRANSFORM,
      async (
        payload: Object3DTransformPayload,
        callback: (
          response: SocketAck<SocketOperationAccepted>
        ) => void
      ) => {
        if (typeof callback !== "function") {
          return;
        }

        const reject = (
          code: string,
          message: string
        ): void => {
          callback({
            ok: false,
            error: {
              code,
              message
            }
          });
        };

        // Validar el rol del emisor.
        if (socket.data.role !== "controller") {
          reject(
            "FORBIDDEN",
            "Only controllers may transform objects"
          );
          return;
        }

        // Validar los datos recibidos.
        if (
          !payload ||
          payload.sessionId !== sessionId ||
          typeof payload.objectId !== "string" ||
          payload.objectId.trim().length === 0
        ) {
          reject(
            "INVALID_PAYLOAD",
            "Invalid object3d transform payload"
          );
          return;
        }

        // Validar el contrato de transformación.
        const parsed =
          transform3DSchema.safeParse(
            payload.transform
          );

        if (!parsed.success) {
          reject(
            "INVALID_TRANSFORM",
            "Invalid transform"
          );
          return;
        }

        try {
          if (!socket.connected) {
            return;
          }

          // Capturar el identificador antes de
          // iniciar el procesamiento asíncrono.
          const objectId = payload.objectId;

          // Asignar la secuencia en orden de recepción.
          const sequence =
            transformSequences.issue(objectId);

          // Verificar que la sesión continúa activa.
          const session =
            await getSessionById(sessionId);

          if (
            !session ||
            session.status === "ended"
          ) {
            reject(
              "SESSION_NOT_FOUND",
              "Session has ended"
            );
            return;
          }

          // Verificar existencia y pertenencia
          // mediante la consulta optimizada de SYNC-01.
          const belongsToProject =
            await object3DBelongsToProject(
              objectId,
              session.projectId
            );

          if (!belongsToProject) {
            reject(
              "OBJECT_3D_NOT_FOUND",
              "Object does not belong to session project"
            );
            return;
          }

          // La conexión pudo finalizar mientras
          // se ejecutaban las consultas.
          if (!socket.connected) {
            return;
          }

          // Descartar transformaciones anteriores
          // a la última secuencia aplicada.
          if (
            !transformSequences.markApplied(
              objectId,
              sequence
            )
          ) {
            reject(
              "STALE_TRANSFORM",
              "A newer transform has already been applied"
            );
            return;
          }

          // Transmitir únicamente transformaciones
          // válidas y no obsoletas.
          socket.to(room).emit(
            SERVER_SOCKET_EVENTS.OBJECT_3D_TRANSFORM,
            {
              sessionId,
              objectId,
              transform: parsed.data
            }
          );

          // Confirmar la aceptación del Backend.
          callback({
            ok: true,
            data: {
              accepted: true
            }
          });
        } catch (error) {
          console.error(
            "[Socket.IO] Object 3D transform rejected:",
            error
          );

          reject(
            "INTERNAL_ERROR",
            "Unable to transform object"
          );
        }
      }
    );



    socket.on(
      CLIENT_SOCKET_EVENTS.SURFACE_UPDATE,
      async (
        payload: SurfaceUpdatePayload,
        callback: (
          response: SocketAck<SocketOperationAccepted>
        ) => void
      ) => {
        const reject = (code: string, message: string): void => {
          callback({
            ok: false,
            error: { code, message }
          });
        };

        if (socket.data.role !== "controller") {
          reject("FORBIDDEN", "Only controllers can update surfaces");
          return;
        }

        if (
          !payload ||
          typeof payload !== "object" ||
          payload.sessionId !== sessionId ||
          typeof payload.surfaceId !== "string"
        ) {
          reject("INVALID_PAYLOAD", "Invalid surface update payload");
          return;
        }

        const corners = quadSchema.safeParse(
          payload.changes?.corners
        );

        if (!corners.success) {
          reject("INVALID_CORNERS", "Invalid surface coordinates");
          return;
        }

        try {
          const session = await getSessionById(sessionId);

          if (!session || session.status === "ended") {
            reject("SESSION_NOT_FOUND", "Session is not active");
            return;
          }

          const surface = await getSurfaceById(payload.surfaceId);

          if (!surface || surface.projectId !== session.projectId) {
            reject("SURFACE_NOT_FOUND", "Surface does not belong to this project");
            return;
          }

          socket.to(room).emit(
            SERVER_SOCKET_EVENTS.SURFACE_UPDATE,
            {
              sessionId,
              surfaceId: surface.id,
              changes: {
                corners: corners.data
              }
            }
          );

          callback({
            ok: true,
            data: {
              accepted: true
            }
          });
        } catch (error) {
          console.error(
            "[Socket.IO] Surface update failed:",
            error
          );

          reject("INTERNAL_ERROR", "Unable to update surface");
        }
      }
    );
    console.log(
      `[Socket.IO] ${role} joined session ${sessionId}`
    );
  } catch (error) {
    console.error(
      "[Socket.IO] Failed to join session:",
      error
    );

    socket.disconnect(true);
    return;
  }

if (role === "player") {
  try {
    await synchronizePlayerPresence(io, sessionId);

    const session = await getSessionById(sessionId);

    if (!session || session.status === "ended") {
      socket.disconnect(true);
      return;
    }

    const project = await getProjectById(session.projectId);

    if (!project) {
      socket.disconnect(true);
      return;
    }

    const [surfaces, media, objects3D] =
    await Promise.all([
      getSurfacesByProject(project.id),
      getMediaByProject(project.id),
      getObjects3DByProject(project.id)
    ]);

    
    socket.emit(SERVER_SOCKET_EVENTS.SCENE_LOAD, {
      sessionId,

      project,

      surfaces,

      media,

      mode: getProjectionMode(sessionId),

      scene3D: {
        objects: objects3D,

        camera: DEFAULT_PROJECTION_CAMERA_3D
      }
    });


    console.log(
      `[Socket.IO] Scene loaded: ${project.id} (${surfaces.length} surfaces)`
    );
  } catch (error) {
    console.error(
      "[Socket.IO] Failed to initialize player scene:",
      error
    );

    socket.disconnect(true);
    return;
  }
}

  socket.on("disconnect", (reason) => {
  console.log(
    `[Socket.IO] ${role} disconnected from ${sessionId}: ${reason}`
  );

  if (role === "player") {
    void synchronizePlayerPresence(io, sessionId).catch(
      (error) => {
        console.error(
          "[Socket.IO] Failed to synchronize player disconnection:",
          error
        );
      }
    );
  }
});
});



async function startServer(): Promise<void> {
  try {
    await testDatabaseConnection();

    await initializeMediaStorage();

    console.log(
      "[MEDIA] Storage directories initialized"
    );

    const resetCount = await resetPlayerConnections();

    console.log(
      `[Server] Reconciled ${resetCount} player connections`
    );

    httpServer.listen(PORT, () => {
      console.log(
        `[SERVER] Servidor disponible en http://localhost:${PORT}`
      );
      console.log("[SOCKET] Socket.IO disponible");
    });
  } catch (error) {
    console.error("[SERVER] Error al iniciar:", error);
    await pool.end();
    process.exitCode = 1;
  }
}

void startServer();