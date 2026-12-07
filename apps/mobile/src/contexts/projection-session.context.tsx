import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode
} from "react";

import { ApiError } from "@/services/api-error";

import type { Socket } from "socket.io-client";

import {
  TransformScheduler
} from "@/services/transform-scheduler.service";

import {
  isValidQuad,
  transform3DSchema,
  SOCKET_CONFIG,
  type Transform3D,
  SERVER_SOCKET_EVENTS,
  type ProjectionSession,
  type ProjectionMode,
  type ProjectionModeUpdatedPayload,
  type Quad
} from "@projection/shared";

import {
  createControllerSocket,
  emitSurfaceUpdate,
  emitObject3DTransform,
  emitProjectionModeUpdate
} from "@/services/socket.service";

import {
  getOpenSessions
} from "@/services/session.service";

import {
  saveProjectionSession,
  clearProjectionSession
} from "@/services/session-storage.service";

interface ProjectionSessionContextValue {
  session: ProjectionSession | null;
  connected: boolean;
  restoring: boolean;
  restoreError: string | null;

  projectionMode: ProjectionMode | null;
  changingProjectionMode: boolean;
  projectionModeError: string | null;

  restoreSession: () => Promise<void>;

  setSession: (
    session: ProjectionSession | null
  ) => void;

  changeProjectionMode: (
    mode: ProjectionMode
  ) => Promise<void>;

   updateObject3DTransform: (
    projectId: string,
    objectId: string,
    transform: Transform3D
  ) => void;

  cancelObject3DTransform: (
    projectId: string,
    objectId: string
  ) => void;

  updateSurfaceCorners: (
    projectId: string,
    surfaceId: string,
    corners: Quad
  ) => void;

}

const ProjectionSessionContext =
  createContext<ProjectionSessionContextValue | null>(null);

interface ProviderProps {
  children: ReactNode;
}

export function ProjectionSessionProvider({
  children
}: ProviderProps) {
  const [session, setSessionState] =
    useState<ProjectionSession | null>(null);

  const [connected, setConnected] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [restoreError, setRestoreError] =
    useState<string | null>(null);

  const [projectionMode, setProjectionMode] =
  useState<ProjectionMode | null>(null);

  const [changingProjectionMode, setChangingProjectionMode] =
    useState(false);

  const [projectionModeError, setProjectionModeError] =
    useState<string | null>(null);

  const changingModeRef = useRef(false);
  const modeRequestIdRef = useRef(0);

  const socketRef = useRef<Socket | null>(null);
  const [transformScheduler] = useState(
    () =>
      new TransformScheduler(
        SOCKET_CONFIG.object3DTransformIntervalMs
      )
  );
  const restoringRef = useRef(false);
  const storageQueueRef = useRef<Promise<void>>(
    Promise.resolve()
  );

  const setSession = useCallback(
    (nextSession: ProjectionSession | null) => {
      // Cancelar transformaciones pendientes
      // al actualizar la sesión de proyección.
      transformScheduler.clear();

      setSessionState(nextSession);
      setRestoreError(null);

      storageQueueRef.current = storageQueueRef.current
        .then(async () => {
          if (
            nextSession &&
            nextSession.status !== "ended"
          ) {
            await saveProjectionSession(
              nextSession.id
            );
          } else {
            await clearProjectionSession();
          }
        })
        .catch((error) => {
          console.warn(
            "[SESSION] Storage error:",
            error
          );
        });
    },
    [transformScheduler]
  );

const restoreSession = useCallback(async () => {
  if (restoringRef.current) return;

  restoringRef.current = true;

  setRestoring(true);
  setRestoreError(null);

  try {
    await storageQueueRef.current;

    // Consultar la sesión abierta del usuario.
    const response = await getOpenSessions();

    const availableSessions =
      response.sessions.filter(
        (item) => item.status !== "ended"
      );

    // Detectar inconsistencias anteriores.
    if (availableSessions.length > 1) {
      setSessionState(null);

      setRestoreError(
        "Se detectaron sesiones duplicadas. " +
        "Es necesario regularizar las vinculaciones."
      );

      console.error(
        "[SESSION] Multiple open sessions detected:",
        availableSessions.map((item) => item.id)
      );

      return;
    }

    // No existe una sesión abierta.
    if (availableSessions.length === 0) {
      setSession(null);

      console.log(
        "[SESSION] No open session found"
      );

      return;
    }

    // Recuperar la única sesión disponible.
    const recoveredSession = availableSessions[0]!;

    setSession(recoveredSession);

    console.log(
      "[SESSION] Restored:",
      recoveredSession.id
    );

} catch (error) {
  let message =
    "No fue posible recuperar la sesión de proyección.";

  if (error instanceof ApiError) {
    switch (error.kind) {
      case "TIMEOUT":
        message =
          "El servidor tardó demasiado en responder. " +
          "Intenta nuevamente.";
        break;

      case "NETWORK":
        message =
          "No fue posible conectar con el servidor. " +
          "Comprueba tu conexión y que Backend esté iniciado.";
        break;

      case "INVALID_RESPONSE":
        message =
          "El servidor devolvió una respuesta inválida.";
        break;

      case "ABORTED":
        message =
          "La consulta de sesión fue cancelada.";
        break;

      case "HTTP":
        if (error.status === 401) {
          message =
            "No fue posible autenticar tu cuenta.";
        } else if (
          error.status !== undefined &&
          error.status >= 500
        ) {
          message =
            "El servidor presentó un error interno. " +
            "Intenta nuevamente.";
        }
        break;
    }
  }

  setRestoreError(message);

  console.warn(
    "[SESSION] Restoration failed:",
    error
  );

} finally {
  restoringRef.current = false;
  setRestoring(false);
}

}, [setSession]);

  useEffect(() => {
    console.log("[RESTORE] Initialization effect executed");

    void restoreSession();
  }, [restoreSession]);

  const sessionId =
    session?.status !== "ended" ? session?.id : undefined;

  useEffect(() => {
      let cancelled = false;
      let socket: Socket | null = null;

      setConnected(false);

      modeRequestIdRef.current += 1;
      changingModeRef.current = false;

      setProjectionMode(null);
      setChangingProjectionMode(false);
      setProjectionModeError(null);

      if (!sessionId) return;

    async function connect() {
      try {
        const controllerSocket =
          await createControllerSocket(sessionId!);

        if (cancelled) {
          controllerSocket.disconnect();
          return;
        }

        socket = controllerSocket;
        socketRef.current = controllerSocket;

        controllerSocket.on("connect", () => {
          setConnected(true);

          console.log(
            "[SOCKET] Controller connected:",
            sessionId
          );
        });
        controllerSocket.on("disconnect", (reason) => {
            transformScheduler.clear();

            setConnected(false);

            modeRequestIdRef.current += 1;
            changingModeRef.current = false;

            setProjectionMode(null);
            setChangingProjectionMode(false);
            setProjectionModeError(null);

            console.log(
              "[SOCKET] Controller disconnected:",
              reason
            );
          });

        controllerSocket.on("connect_error", (error) => {
          transformScheduler.clear();

          setConnected(false);

          console.warn(
            "[SOCKET] Connection error:",
            error.message
          );
        });

        controllerSocket.on(
          "session:ended",
          (payload: { sessionId: string }) => {
            if (payload.sessionId !== sessionId) return;

            setSession(null);
          }
        );

      controllerSocket.on(
        SERVER_SOCKET_EVENTS.PROJECTION_MODE_UPDATED,
        (payload: ProjectionModeUpdatedPayload) => {
          if (
            cancelled ||
            payload.sessionId !== sessionId
          ) {
            return;
          }

          if (
            payload.mode !== "calibration" &&
            payload.mode !== "projection"
          ) {
            return;
          }

          setProjectionMode(payload.mode);
          setProjectionModeError(null);

          console.log(
            "[SOCKET] Projection mode updated:",
            payload.mode
          );
        }
      );

        controllerSocket.connect();
      } catch (error) {
        if (!cancelled) {
          console.error(
            "[SOCKET] Initialization failed:",
            error
          );
        }
      }
    }

    void connect();

    return () => {
      cancelled = true;
      transformScheduler.clear();

      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
      }

      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [sessionId, setSession, transformScheduler]);

  const changeProjectionMode = useCallback(
    async (mode: ProjectionMode): Promise<void> => {
      const socket = socketRef.current;

      if (
        !socket?.connected ||
        !sessionId ||
        projectionMode === null ||
        changingModeRef.current ||
        projectionMode === mode
      ) {
        return;
      }

      const requestId = ++modeRequestIdRef.current;

      changingModeRef.current = true;

      setChangingProjectionMode(true);
      setProjectionModeError(null);

      try {
        await emitProjectionModeUpdate(socket, {
          sessionId,
          mode
        });
      } catch (error) {
        if (
          modeRequestIdRef.current !== requestId ||
          socketRef.current !== socket
        ) {
          return;
        }

        setProjectionModeError(
          "No fue posible confirmar el cambio de modo."
        );

        console.warn(
          "[SESSION] Projection mode update failed:",
          error
        );
      } finally {
        if (
          modeRequestIdRef.current === requestId &&
          socketRef.current === socket
        ) {
          changingModeRef.current = false;
          setChangingProjectionMode(false);
        }
      }
    },
    [sessionId, projectionMode]
  );

  /** Programa la sincronización temporal de una transformación 3D. */
  const updateObject3DTransform = useCallback(
    (projectId: string, objectId: string, transform: Transform3D): void => {
      const socket = socketRef.current;

      if (
        !socket?.connected ||
        !session ||
        session.status === "ended" ||
        session.projectId !== projectId ||
        objectId.trim().length === 0
      ) {
        return;
      }

      const parsed = transform3DSchema.safeParse(transform);
      if (!parsed.success) return;

      transformScheduler.schedule(
        {
          sessionId: session.id,
          objectId,
          transform: parsed.data
        },
        (payload) => {
          if (socketRef.current !== socket || !socket.connected) return;
          emitObject3DTransform(socket, payload);
        }
      );
    },
    [session, transformScheduler]
  );


  /**
   * Cancela las transformaciones tridimensionales
   * pendientes de un objeto específico.
   *
   * No modifica el estado persistido en MariaDB.
   * No cancela eventos que ya fueron transmitidos.
   *
   * Se utiliza antes de guardar, descartar,
   * eliminar o abandonar la edición de un objeto.
   */
  const cancelObject3DTransform = useCallback(
    (
      projectId: string,
      objectId: string
    ): void => {
      if (
        !session ||
        session.projectId !== projectId ||
        objectId.trim().length === 0
      ) {
        return;
      }

      transformScheduler.cancel(
        session.id,
        objectId
      );
    },
    [session, transformScheduler]
  );



  const updateSurfaceCorners = useCallback(
    (
      projectId: string,
      surfaceId: string,
      corners: Quad
    ) => {
      const socket = socketRef.current;

      if (
        !socket?.connected ||
        !session ||
        session.status === "ended" ||
        session.projectId !== projectId ||
        !isValidQuad(corners)
      ) {
        return;
      }

      emitSurfaceUpdate(socket, {
        sessionId: session.id,
        surfaceId,
        changes: {
          corners
        }
      });
    },
    [session]
  );

  return (
    <ProjectionSessionContext.Provider
      value={{
        session,
        connected,
        restoring,
        restoreError,
        projectionMode,
        changingProjectionMode,
        projectionModeError,
        restoreSession,
        setSession,
        changeProjectionMode,
        updateSurfaceCorners,
        updateObject3DTransform,
        cancelObject3DTransform
      }}
    >
      {children}
    </ProjectionSessionContext.Provider>
  );

}

export function useProjectionSession() {
  const context = useContext(ProjectionSessionContext);

  if (!context) {
    throw new Error(
      "useProjectionSession must be used within ProjectionSessionProvider"
    );
  }

  return context;
}
