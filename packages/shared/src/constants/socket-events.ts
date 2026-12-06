
import type {
  ClientToServerEvents,
  ServerToClientEvents
} from "../types/socket.types.js";

/**
 * Eventos emitidos por los clientes
 * y recibidos por el servidor.
 */
export const CLIENT_SOCKET_EVENTS = {
  SESSION_JOIN: "session:join",
  PROJECTION_MODE_UPDATE: "projection:mode:update",

  // Superficies 2D
  SURFACE_UPDATE: "surface:update",

  // Objetos 3D
  OBJECT_3D_TRANSFORM: "object3d:transform",

  // Reproducción multimedia
  MEDIA_PLAY: "media:play",
  MEDIA_PAUSE: "media:pause",
  MEDIA_SEEK: "media:seek",
  MEDIA_STATE: "media:state"
} as const satisfies Record<
  string,
  keyof ClientToServerEvents
>;

/**
 * Eventos emitidos por el servidor
 * y recibidos por los clientes.
 */
export const SERVER_SOCKET_EVENTS = {
  SESSION_STATE: "session:state",
  PROJECTION_MODE_UPDATED: "projection:mode:updated",
  SCENE_LOAD: "scene:load",

  // Superficies 2D
  SURFACE_CREATE: "surface:create",
  SURFACE_UPDATE: "surface:update",
  SURFACE_MEDIA_UPDATE: "surface:media-update",
  SURFACE_DELETE: "surface:delete",

  // Objetos 3D
  OBJECT_3D_UPSERT: "object3d:upsert",
  OBJECT_3D_DELETE: "object3d:delete",
  OBJECT_3D_TRANSFORM: "object3d:transform",

  // Reproducción multimedia
  MEDIA_PLAY: "media:play",
  MEDIA_PAUSE: "media:pause",
  MEDIA_SEEK: "media:seek",
  MEDIA_STATE: "media:state"
} as const satisfies Record<
  string,
  keyof ServerToClientEvents
>;

/**
 * Agrupación de eventos Socket.IO.
 */
export const SOCKET_EVENTS = {
  CLIENT: CLIENT_SOCKET_EVENTS,
  SERVER: SERVER_SOCKET_EVENTS
} as const;

/**
 * Tipos derivados de las constantes.
 */
export type ClientSocketEventName =
  typeof CLIENT_SOCKET_EVENTS[
    keyof typeof CLIENT_SOCKET_EVENTS
  ];

export type ServerSocketEventName =
  typeof SERVER_SOCKET_EVENTS[
    keyof typeof SERVER_SOCKET_EVENTS
  ];

/**
 * Configuración de comunicación en tiempo real.
 */
export const SOCKET_CONFIG = {
  surfaceUpdateIntervalMs: 50,
  object3DTransformIntervalMs: 50,

  acknowledgmentTimeoutMs: 5000,
  reconnectionAttempts: 10,
  reconnectionDelayMs: 1000,
  reconnectionDelayMaxMs: 5000
} as const;

/**
 * Prefijo utilizado para construir
 * nombres de salas internas.
 *
 * No debe utilizarse como mecanismo
 * de autorización.
 */
export const SOCKET_ROOM_PREFIX = "session" as const;

/**
 * Construye el identificador interno
 * de una sala de Socket.IO.
 */
export function getSessionRoom(
  sessionId: string
): string {
  return `${SOCKET_ROOM_PREFIX}:${sessionId}`;
}
