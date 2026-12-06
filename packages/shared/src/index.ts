
export type {
  UUID,
  ISODateString,
  NormalizedCoordinate,
  Point,
  Quad,
  Dimensions,
  Timestamps
} from "./types/common.types.js";

export type {
  User,
  RegisterRequest,
  LoginRequest,
  AuthTokens,
  AuthResponse,
  CurrentUserResponse,
  RefreshTokenRequest,
  RefreshTokenResponse,
  LogoutRequest
} from "./types/auth.types.js";

export type {
  ProjectStatus,
  ProjectSettings,
  Project,
  CreateProjectRequest,
  UpdateProjectRequest,
  ProjectResponse,
  ProjectListResponse
} from "./types/project.types.js";

export type {
  Surface,
  CreateSurfaceRequest,
  UpdateSurfaceRequest,
  SurfaceResponse,
  SurfaceListResponse
} from "./types/surface.types.js";


export type {
  MediaType,
  SupportedMediaMimeType,
  SupportedVideoInputExtension,
  SupportedVideoInputMimeType,
  MediaStatus,
  MediaAsset,
  UploadMediaFields,
  UpdateMediaRequest,
  MediaResponse,
  MediaListResponse
} from "./types/media.types.js";



export type {
  ProjectionSessionStatus,
  PlayerConnectionStatus,
  ProjectionSession,
  CreateSessionRequest,
  SessionResponse,
  PairSessionRequest,
  CreatePairingRequest,
  CreatePairingResponse,
  PairingStatusRequest,
  PairingStatus,
  PairingStatusResponse,
  PlayerCredentials,
  PairSessionResponse,
  SessionStatusResponse,
  EndSessionRequest,
  PendingPairing,
  PendingPairingStatus,
  OpenSessionsResponse
} from "./types/session.types.js";



export type {
  ApiErrorCode,
  ValidationIssue,
  ApiError,
  ApiErrorResponse,
  PaginationQuery,
  PaginationMeta,
  PaginatedResponse,
  ApiSuccess,
  ApiFailure,
  ApiResult
} from "./types/api.types.js";


export type {
  ProjectionMode,
  ProjectionModeUpdatePayload,
  ProjectionModeUpdatedPayload,
  SocketClientRole,
  SessionJoinPayload,
  SessionJoinResponse,
  SessionStatePayload,
  SceneLoadPayload,
  Object3DUpsertPayload,
  Object3DDeletePayload,
  Object3DTransformPayload,
  SurfaceCreatePayload,
  SurfaceUpdatePayload,
  SurfaceUpdatedPayload,
  SurfaceMediaUpdatePayload,
  SurfaceDeletePayload,
  MediaPlaybackTarget,
  MediaPlayPayload,
  MediaPausePayload,
  MediaSeekPayload,
  MediaPlaybackStatePayload,
  SocketErrorPayload,
  SocketAck,
  SocketOperationAccepted,
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData,
  SurfaceCalibrationChanges
} from "./types/socket.types.js";


export {
  userNameSchema,
  emailSchema,
  passwordSchema,
  registerRequestSchema,
  loginRequestSchema,
  refreshTokenRequestSchema,
  logoutRequestSchema
} from "./schemas/auth.schema.js";


export {
  projectNameSchema,
  projectDescriptionSchema,
  projectStatusSchema,
  canvasDimensionsSchema,
  backgroundColorSchema,
  projectSettingsSchema,
  DEFAULT_PROJECT_SETTINGS,
  createProjectRequestSchema,
  updateProjectRequestSchema
} from "./schemas/project.schema.js";


export {
  normalizedCoordinateSchema,
  pointSchema,
  isValidQuad,
  quadSchema,
  surfaceNameSchema,
  surfaceOpacitySchema,
  surfaceZIndexSchema,
  surfaceMediaIdSchema,
  DEFAULT_SURFACE_CORNERS,
  createSurfaceRequestSchema,
  updateSurfaceRequestSchema
} from "./schemas/surface.schema.js";



export {
  MEBIBYTE,
  MEDIA_LIMITS,
  mediaTypeSchema,
  supportedMediaMimeTypeSchema,
  supportedVideoInputExtensionSchema,
  supportedVideoInputMimeTypeSchema,
  videoInputSizeBytesSchema,
  videoUploadMetadataSchema,
  mediaStatusSchema,
  mediaNameSchema,
  mediaDimensionsSchema,
  mediaSizeBytesSchema,
  mediaDurationSchema,
  isMediaMimeCompatible,
  mediaFileMetadataSchema,
  uploadMediaFieldsSchema,
  updateMediaRequestSchema
} from "./schemas/media.schema.js";




export {
  PAIRING_CONFIG,
  sessionUUIDSchema,
  projectionSessionStatusSchema,
  playerConnectionStatusSchema,
  pairingCodeSchema,
  createSessionRequestSchema,
  createPairingRequestSchema,
  createPairingResponseSchema,
  pairSessionRequestSchema,
  pairingStatusRequestSchema,
  pairingStatusResponseSchema,
  endSessionRequestSchema,
  playerTokenSchema,
  playerCredentialsSchema,
  sessionIdParamsSchema
} from "./schemas/session.schema.js";


export {
  API_PREFIX,
  API_VERSION,
  AUTH_ROUTES,
  PROJECT_ROUTES,
  SURFACE_ROUTES,
  MEDIA_ROUTES,
  SESSION_ROUTES,
  API_ROUTES,
  HTTP_METHOD,
  HTTP_STATUS,
  HTTP_HEADERS,
  CONTENT_TYPES,
  OBJECT_3D_ROUTES,
  PAGINATION_DEFAULTS
} from "./constants/api.constants.js";


export {
  CLIENT_SOCKET_EVENTS,
  SERVER_SOCKET_EVENTS,
  SOCKET_EVENTS,
  SOCKET_CONFIG,
  SOCKET_ROOM_PREFIX,
  getSessionRoom
} from "./constants/socket-events.js";

export type {
  ClientSocketEventName,
  ServerSocketEventName
} from "./constants/socket-events.js";


export {
  DEFAULT_PROJECTION_CANVAS,
  DEFAULT_PROJECTION_CORNERS,
  NORMALIZED_COORDINATE_RANGE,
  QUAD_CORNER_INDEX,
  QUAD_CORNER_COUNT,
  PROJECTION_GEOMETRY,
  DEFAULT_PROJECTION_SURFACE,
  PROJECTION_LIMITS,
  PLAYER_RENDER_CONFIG,
  PLAYBACK_CONFIG,
  SURFACE_EDITOR_CONFIG,
  normalizedToPixels,
  pixelsToNormalized,
  clampNormalized
} from "./constants/projection.constants.js";


export {
  GIBIBYTE,
  VIDEO_UPLOAD_LIMITS,
  SUPPORTED_VIDEO_INPUT_EXTENSIONS,
  SUPPORTED_VIDEO_INPUT_MIME_TYPES,
  VIDEO_PROCESSING_CONFIG
} from "./constants/media.constants.js";


export type {
  Vector3D,
  Transform3D,
  Geometry3DType,
  BoxGeometry3D,
  PlaneGeometry3D,
  SphereGeometry3D,
  CylinderGeometry3D,
  ConeGeometry3D,
  Geometry3D,
  Material3D,
  ProjectionObject3D,
  ProjectionCamera3D,
  CreateObject3DRequest,
  UpdateObject3DRequest,
  Object3DResponse,
  Object3DListResponse,
  ProjectionScene3D
} from "./types/projection-3d.types.js";



export {
  GEOMETRY_3D_TYPES,
  PROJECTION_3D_LIMITS,
  COORDINATE_SYSTEM_3D,
  DEFAULT_TRANSFORM_3D,
  DEFAULT_GEOMETRY_3D,
  DEFAULT_MATERIAL_3D,
  DEFAULT_PROJECTION_CAMERA_3D
} from "./constants/projection-3d.constants.js";



export {
  object3DNameSchema,
  position3DSchema,
  rotation3DSchema,
  scale3DSchema,
  transform3DSchema,
  dimension3DSchema,
  geometry3DTypeSchema,
  boxGeometry3DSchema,
  planeGeometry3DSchema,
  sphereGeometry3DSchema,
  cylinderGeometry3DSchema,
  coneGeometry3DSchema,
  geometry3DSchema,
  material3DSchema,
  projectionCamera3DSchema,
  createObject3DRequestSchema,
  updateObject3DRequestSchema
} from "./schemas/projection-3d.schema.js";
