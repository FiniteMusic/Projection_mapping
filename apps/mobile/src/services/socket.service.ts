
import { io, type Socket } from "socket.io-client";

import {
  CLIENT_SOCKET_EVENTS,
  SOCKET_CONFIG,
  type Object3DTransformPayload,
  type SurfaceUpdatePayload,
  type ProjectionModeUpdatePayload,
  type ProjectionModeUpdatedPayload,
  type SocketAck,
  type SocketOperationAccepted
} from "@projection/shared";

import { getStoredTokens } from "./auth.service";

const SERVER_URL = process.env.EXPO_PUBLIC_API_URL;

/**
 * Tiempo máximo de espera para la confirmación
 * de una transformación tridimensional.
 */
const OBJECT_3D_ACK_TIMEOUT_MS = 3000;

/**
 * Crea una conexión Socket.IO autenticada
 * para el controlador de proyección.
 */
export async function createControllerSocket(
  sessionId: string
): Promise<Socket> {
  if (!SERVER_URL) {
    throw new Error(
      "EXPO_PUBLIC_API_URL is not configured"
    );
  }

  const tokens = await getStoredTokens();

  if (!tokens) {
    throw new Error("No authenticated session");
  }

  const socket = io(SERVER_URL, {
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 5000,
    auth: {
      token: tokens.accessToken,
      role: "controller",
      sessionId
    }
  });

  return socket;
}

/**
 * Transmite una actualización temporal
 * de una superficie bidimensional.
 */
export function emitSurfaceUpdate(
  socket: Socket,
  payload: SurfaceUpdatePayload
): void {
  if (!socket.connected) {
    return;
  }

  socket.volatile.emit(
    CLIENT_SOCKET_EVENTS.SURFACE_UPDATE,
    payload,
    (response: SocketAck<SocketOperationAccepted>) => {
      if (!response.ok) {
        console.warn(
          "[SOCKET] Surface update rejected:",
          response.error
        );
      }
    }
  );
}

/**
 * Solicita un cambio de modo de proyección
 * y espera la confirmación del servidor.
 */
export async function emitProjectionModeUpdate(
  socket: Socket,
  payload: ProjectionModeUpdatePayload
): Promise<ProjectionModeUpdatedPayload> {
  if (!socket.connected) {
    throw new Error(
      "Controller socket is not connected"
    );
  }

  const response: SocketAck<ProjectionModeUpdatedPayload> =
    await socket
      .timeout(SOCKET_CONFIG.acknowledgmentTimeoutMs)
      .emitWithAck(
        CLIENT_SOCKET_EVENTS.PROJECTION_MODE_UPDATE,
        payload
      );

  if (!response.ok) {
    throw new Error(response.error.message);
  }

  return response.data;
}

/**
 * Transmite una transformación tridimensional
 * temporal durante la edición de una escena.
 *
 * Características:
 *
 * - Requiere una conexión activa.
 * - Conserva la naturaleza volátil del evento.
 * - Establece un timeout para la confirmación.
 * - Gestiona respuestas rechazadas.
 * - Gestiona desconexiones durante la operación.
 * - No reintenta transformaciones obsoletas.
 * - No realiza operaciones de persistencia.
 *
 * La confirmación corresponde a la aceptación
 * del Backend, no a la renderización en Player.
 */
export function emitObject3DTransform(
  socket: Socket,
  payload: Object3DTransformPayload
): void {
  // Evitar transmisiones cuando no existe
  // una conexión activa.
  if (!socket.connected) {
    return;
  }

  socket.volatile
    .timeout(OBJECT_3D_ACK_TIMEOUT_MS)
    .emit(
      CLIENT_SOCKET_EVENTS.OBJECT_3D_TRANSFORM,
      payload,
      (
        error: Error | null,
        response?: SocketAck<SocketOperationAccepted>
      ) => {
        // Timeout o desconexión durante
        // la espera de la confirmación.
        if (error) {
          console.warn(
            "[SOCKET] Object transform not acknowledged:",
            {
              sessionId: payload.sessionId,
              objectId: payload.objectId,
              connected: socket.connected,
              message: error.message
            }
          );

          return;
        }

        // Validación defensiva de la respuesta.
        if (
          !response ||
          typeof response.ok !== "boolean"
        ) {
          console.warn(
            "[SOCKET] Invalid object transform acknowledgment:",
            {
              sessionId: payload.sessionId,
              objectId: payload.objectId
            }
          );

          return;
        }

        // El servidor recibió la operación,
        // pero rechazó su procesamiento.
        if (!response.ok) {
          console.warn(
            "[SOCKET] Object transform rejected:",
            {
              sessionId: payload.sessionId,
              objectId: payload.objectId,
              error: response.error
            }
          );

          return;
        }

        // Confirmación positiva del Backend.
        // No se genera un registro por cada éxito
        // para evitar saturar la consola.
      }
    );
}
