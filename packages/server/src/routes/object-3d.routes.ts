
import { Router } from "express";

import type { Response } from "express";
import type { Server } from "socket.io";

import {
  createObject3DRequestSchema,
  updateObject3DRequestSchema,
  getSessionRoom,
  SERVER_SOCKET_EVENTS
} from "@projection/shared";

import {
  requireAuth
} from "../middleware/auth.middleware.js";

import { getActiveSessionIdsByProject } from "../repositories/session.repository.js";

import {
  projectBelongsToUser
} from "../repositories/surface.repository.js";

import {
  createObject3D,
  getObjects3DByProject,
  getObject3DForUser,
  updateObject3D,
  deleteObject3D,
  Object3DRepositoryError
} from "../repositories/object-3d.repository.js";

import {
  transformRevisionGuard
} from "../services/transform-revision.service.js";
export const object3DRouter = Router();

object3DRouter.use(requireAuth);

/** Emitir después de confirmar la escritura en la base de datos. */
async function broadcast3D(
  req: import("express").Request,
  projectId: string,
  event: "upsert" | "delete",
  payload: { object?: import("@projection/shared").ProjectionObject3D; objectId?: string }
): Promise<void> {
  try {
    const io = req.app.get("io") as Server;
    const ids = await getActiveSessionIdsByProject(projectId);
    for (const sessionId of ids) {
      if (event === "upsert" && payload.object) {
        io.to(getSessionRoom(sessionId)).emit(
          SERVER_SOCKET_EVENTS.OBJECT_3D_UPSERT,
          { sessionId, object: payload.object }
        );
      } else if (event === "delete" && payload.objectId) {
        io.to(getSessionRoom(sessionId)).emit(
          SERVER_SOCKET_EVENTS.OBJECT_3D_DELETE,
          { sessionId, objectId: payload.objectId }
        );
      }
    }
  } catch (error) {
    // La persistencia ya se confirmó; nunca volverla a ejecutar por un error de emisión.
    console.error("[Socket.IO] Object3D broadcast failed:", error);
  }
}


/**
 * Gestiona errores controlados del repositorio.
 */
function handleRepositoryError(
  error: unknown,
  res: Response
): boolean {
  if (
    !(error instanceof Object3DRepositoryError)
  ) {
    return false;
  }

  switch (error.code) {
    case "PROJECT_NOT_FOUND":
      res.status(404).json({
        error: error.code
      });
      return true;

    case "OBJECT_3D_LIMIT_REACHED":
      res.status(409).json({
        error: error.code
      });
      return true;

    case "INVALID_MEDIA_REFERENCE":
      res.status(400).json({
        error: error.code
      });
      return true;
  }

  return false;
}

/**
 * Crear un objeto tridimensional.
 */
object3DRouter.post(
  "/projects/:projectId/objects-3d",
  async (req, res) => {
    const projectId = String(
      req.params.projectId
    );

    const parsed =
      createObject3DRequestSchema.safeParse(
        req.body
      );

    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        details: parsed.error.flatten()
      });
      return;
    }

    try {
      const object = await createObject3D(
        projectId,
        req.user!.id,
        parsed.data
      );

      res.status(201).json({ object });
      await broadcast3D(req, object.projectId, "upsert", { object });

    } catch (error) {
      if (!handleRepositoryError(error, res)) {
        throw error;
      }
    }
  }
);

/**
 * Listar los objetos de un proyecto.
 */
object3DRouter.get(
  "/projects/:projectId/objects-3d",
  async (req, res) => {
    const projectId = String(
      req.params.projectId
    );

    const ownsProject =
      await projectBelongsToUser(
        projectId,
        req.user!.id
      );

    if (!ownsProject) {
      res.status(404).json({
        error: "PROJECT_NOT_FOUND"
      });
      return;
    }

    const objects =
      await getObjects3DByProject(projectId);

    res.status(200).json({ objects });
  }
);

/**
 * Consultar un objeto tridimensional.
 */
object3DRouter.get(
  "/objects-3d/:objectId",
  async (req, res) => {
    const object = await getObject3DForUser(
      String(req.params.objectId),
      req.user!.id
    );

    if (!object) {
      res.status(404).json({
        error: "OBJECT_3D_NOT_FOUND"
      });
      return;
    }

    res.status(200).json({ object });
  }
);



/**
 * Restaura el estado persistido de un objeto 3D.
 *
 * No modifica MariaDB.
 * Invalida las transformaciones temporales
 * y sincroniza el objeto con Player.
 */
object3DRouter.post(
  "/objects-3d/:objectId/restore",
  async (req, res) => {
    const objectId = String(
      req.params.objectId
    );

    try {
      const object = await getObject3DForUser(
        objectId,
        req.user!.id
      );

      if (!object) {
        res.status(404).json({
          error: "OBJECT_3D_NOT_FOUND"
        });
        return;
      }

      // Invalidar las transformaciones
      // temporales anteriores.
      transformRevisionGuard.invalidate(
        object.id
      );

      // Recuperar el estado persistido en Player.
      await broadcast3D(
        req,
        object.projectId,
        "upsert",
        { object }
      );

      res.status(200).json({
        object
      });

    } catch (error) {
      if (!handleRepositoryError(error, res)) {
        throw error;
      }
    }
  }
);


/**
 * Actualizar un objeto tridimensional.
 */
object3DRouter.patch(
  "/objects-3d/:objectId",
  async (req, res) => {
    const objectId = String(
      req.params.objectId
    );

    const parsed =
      updateObject3DRequestSchema.safeParse(
        req.body
      );

    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        details: parsed.error.flatten()
      });
      return;
    }

    try {
      const object = await updateObject3D(
        objectId,
        req.user!.id,
        parsed.data
      );

      if (!object) {
        res.status(404).json({
          error: "OBJECT_3D_NOT_FOUND"
        });
        return;
      }

      // La escritura ya fue confirmada.
      // Invalidar las transformaciones anteriores.
      transformRevisionGuard.invalidate(
        object.id
      );

      // Sincronizar el estado persistido.
      await broadcast3D(
        req,
        object.projectId,
        "upsert",
        { object }
      );

      res.status(200).json({
        object
      });

    } catch (error) {
      if (!handleRepositoryError(error, res)) {
        throw error;
      }
    }
  }
);



/**
 * Eliminar un objeto tridimensional.
 */
object3DRouter.delete(
  "/objects-3d/:objectId",
  async (req, res) => {
    const objectId = String(
      req.params.objectId
    );

    const existing =
      await getObject3DForUser(
        objectId,
        req.user!.id
      );

    if (!existing) {
      res.status(404).json({
        error: "OBJECT_3D_NOT_FOUND"
      });
      return;
    }

    const deleted = await deleteObject3D(
      objectId,
      req.user!.id
    );

    if (!deleted) {
      res.status(404).json({
        error: "OBJECT_3D_NOT_FOUND"
      });
      return;
    }

    // Invalidar transformaciones pendientes
    // del objeto eliminado.
    transformRevisionGuard.invalidate(
      objectId
    );

    // Notificar la eliminación a Player.
    await broadcast3D(
      req,
      existing.projectId,
      "delete",
      { objectId }
    );

    res.status(204).send();
  }
);
