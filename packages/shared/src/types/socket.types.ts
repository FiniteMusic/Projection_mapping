
import type {
  UUID,
  ISODateString,
  Quad
} from "./common.types.js";

import type {
  Project
} from "./project.types.js";

import type {
  Surface
} from "./surface.types.js";

import type {
  ProjectionScene3D,
  ProjectionObject3D,
  Transform3D
} from "./projection-3d.types.js";

import type {
  MediaAsset
} from "./media.types.js";

import type {
  ProjectionSessionStatus,
  PlayerConnectionStatus
} from "./session.types.js";

/**
 * Roles admitidos en una sesión Socket.IO.
 */
export type SocketClientRole =
  | "controller"
  | "player";

/**
 * Solicitud para entrar en una sesión.
 *
 * La identidad y el rol se verifican
 * mediante las credenciales del socket.
 */
export interface SessionJoinPayload {
  sessionId: UUID;
}

/**
 * Confirmación de entrada a una sesión.
 */
export interface SessionJoinResponse {
  sessionId: UUID;
  role: SocketClientRole;
  joined: true;
}

/**
 * Estado general de la sesión.
 */
export interface SessionStatePayload {
  sessionId: UUID;
  status: ProjectionSessionStatus;
  playerConnectionStatus: PlayerConnectionStatus;
}


export type ProjectionMode =
  | "calibration"
  | "projection";

export interface ProjectionModeUpdatePayload {
  sessionId: UUID;
  mode: ProjectionMode;
}

export interface ProjectionModeUpdatedPayload {
  sessionId: UUID;
  mode: ProjectionMode;
}
/**
 * Escena completa que recibe el reproductor.
 *
 * Se utiliza al iniciar o recuperar
 * una conexión.
 */


export interface SceneLoadPayload {
  sessionId: UUID;
  project: Project;
  surfaces: Surface[];
  media: MediaAsset[];
  mode: ProjectionMode;

  scene3D?: ProjectionScene3D;
}
/**
 * Notificación de creación de superficie.
 *
 * Se emite después de guardar la superficie
 * mediante REST.
 */
export interface Object3DUpsertPayload {
  sessionId: UUID;
  object: ProjectionObject3D;
}

export interface Object3DDeletePayload {
  sessionId: UUID;
  objectId: UUID;
}

/** Cambio temporal transmitido durante arrastre; no se persiste aquí. */
export interface Object3DTransformPayload {
  sessionId: UUID;
  objectId: UUID;
  transform: Transform3D;
}

export interface SurfaceCreatePayload {
  sessionId: UUID;
  surface: Surface;
}



/**
 * Cambios temporales de calibración.
 *
 * Contiene exclusivamente las cuatro
 * esquinas de una superficie.
 *
 * No representa una actualización
 * persistente en PostgreSQL.
 */
export interface SurfaceCalibrationChanges {
  corners: Quad;
}

/**
 * Actualización temporal de superficie.
 *
 * Android envía las coordenadas durante
 * la manipulación de los vértices.
 *
 * No implica persistencia en PostgreSQL.
 */
export interface SurfaceUpdatePayload {
  sessionId: UUID;
  surfaceId: UUID;
  changes: SurfaceCalibrationChanges;
}

/**
 * Actualización temporal retransmitida
 * por el servidor.
 *
 * Contiene las coordenadas validadas
 * de la superficie modificada.
 */
export interface SurfaceUpdatedPayload {
  sessionId: UUID;
  surfaceId: UUID;
  changes: SurfaceCalibrationChanges;
}


export interface SurfaceMediaUpdatePayload {
  sessionId: UUID;
  surfaceId: UUID;
  mediaId: UUID | null;
  media: MediaAsset | null;
}

/**
 * Notificación de eliminación.
 *
 * Se emite después de eliminar
 * la superficie mediante REST.
 */
export interface SurfaceDeletePayload {
  sessionId: UUID;
  surfaceId: UUID;
}

/**
 * Identifica una superficie y el recurso
 * multimedia asociado a su reproducción.
 *
 * El servidor comprobará que el recurso
 * corresponde a la superficie.
 */
export interface MediaPlaybackTarget {
  sessionId: UUID;
  surfaceId: UUID;
}

/**
 * Solicitud para iniciar reproducción.
 */
export interface MediaPlayPayload
  extends MediaPlaybackTarget {}

/**
 * Solicitud para pausar reproducción.
 */
export interface MediaPausePayload
  extends MediaPlaybackTarget {}

/**
 * Solicitud para cambiar la posición
 * de reproducción.
 */
export interface MediaSeekPayload
  extends MediaPlaybackTarget {
  timeSeconds: number;
}

/**
 * Estado de reproducción comunicado
 * por el reproductor.
 */
export interface MediaPlaybackStatePayload
  extends MediaPlaybackTarget {
  playing: boolean;
  currentTimeSeconds: number;
  durationSeconds: number | null;
}

/**
 * Error de operación en Socket.IO.
 */
export interface SocketErrorPayload {
  code: string;
  message: string;
}

/**
 * Respuesta estándar de confirmación
 * para operaciones Socket.IO.
 */
export type SocketAck<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      error: SocketErrorPayload;
    };

/**
 * Confirmación de una operación
 * sin datos adicionales.
 */
export interface SocketOperationAccepted {
  accepted: true;
}

/**
 * Eventos emitidos por el cliente
 * y recibidos por el servidor.
 *
 * Los eventos utilizan callbacks
 * para confirmar la recepción.
 */
export interface ClientToServerEvents {
  "session:join": (
    payload: SessionJoinPayload,
    callback: (
      response: SocketAck<SessionJoinResponse>
    ) => void
  ) => void;

  "object3d:transform": (
    payload: Object3DTransformPayload,
    callback: (response: SocketAck<SocketOperationAccepted>) => void
  ) => void;

  "surface:update": (
    payload: SurfaceUpdatePayload,
    callback: (
      response: SocketAck<SocketOperationAccepted>
    ) => void
  ) => void;

  "media:play": (
    payload: MediaPlayPayload,
    callback: (
      response: SocketAck<SocketOperationAccepted>
    ) => void
  ) => void;

  "media:pause": (
    payload: MediaPausePayload,
    callback: (
      response: SocketAck<SocketOperationAccepted>
    ) => void
  ) => void;

  "media:seek": (
    payload: MediaSeekPayload,
    callback: (
      response: SocketAck<SocketOperationAccepted>
    ) => void
  ) => void;
  "media:state": (
    payload: MediaPlaybackStatePayload
  ) => void;
  "projection:mode:update": (
  payload: ProjectionModeUpdatePayload,
  callback: (
    response: SocketAck<ProjectionModeUpdatedPayload>
  ) => void
) => void;       
}

/**
 * Eventos emitidos por el servidor
 * y recibidos por los clientes.
 */
export interface ServerToClientEvents {
  "session:state": (
    payload: SessionStatePayload
  ) => void;

  "scene:load": (
    payload: SceneLoadPayload
  ) => void;

  "object3d:upsert": (
    payload: Object3DUpsertPayload
  ) => void;

  "object3d:delete": (
    payload: Object3DDeletePayload
  ) => void;

  "object3d:transform": (
    payload: Object3DTransformPayload
  ) => void;

  "surface:create": (
    payload: SurfaceCreatePayload
  ) => void;

 
  "surface:update": (
    payload: SurfaceUpdatedPayload
  ) => void;

  "surface:media-update": (
    payload: SurfaceMediaUpdatePayload
  ) => void;

  "surface:delete": (
    payload: SurfaceDeletePayload
  ) => void;


  "media:play": (
    payload: MediaPlayPayload
  ) => void;

  "media:pause": (
    payload: MediaPausePayload
  ) => void;

  "media:seek": (
    payload: MediaSeekPayload
  ) => void;

  "media:state": (
    payload: MediaPlaybackStatePayload
  ) => void;
  "projection:mode:updated": (
  payload: ProjectionModeUpdatedPayload
) => void;
}

/**
 * Eventos utilizados para comunicar
 * información entre instancias
 * del servidor Socket.IO.
 *
 * Reservado para escalabilidad futura.
 */
export interface InterServerEvents {}

/**
 * Datos asociados a cada conexión
 * después de autenticarla.
 */
export interface SocketData {
  sessionId?: UUID;
  role?: SocketClientRole;
  authenticatedAt?: ISODateString;
}
