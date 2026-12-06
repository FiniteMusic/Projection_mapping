
/**
 * Unidades de almacenamiento.
 */
export const GIBIBYTE = 1024 ** 3;

/**
 * Configuración para la recepción de videos.
 */
export const VIDEO_UPLOAD_LIMITS = {
  maxBytes: GIBIBYTE
} as const;

/**
 * Extensiones de video admitidas como entrada.
 */
export const SUPPORTED_VIDEO_INPUT_EXTENSIONS = [
  ".mp4",
  ".mov",
  ".mkv",
  ".webm",
  ".avi",
  ".mpeg",
  ".mpg",
  ".wmv",
  ".ts",
  ".mts",
  ".m2ts",
  ".3gp"
] as const;

/**
 * Tipos MIME admitidos como entrada de video.
 *
 * El MIME declarado por el cliente no sustituye
 * la validación del contenido mediante FFprobe.
 */
export const SUPPORTED_VIDEO_INPUT_MIME_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/x-matroska",
  "video/webm",
  "video/x-msvideo",
  "video/avi",
  "video/mpeg",
  "video/x-ms-wmv",
  "video/mp2t",
  "video/3gpp"
] as const;

/**
 * Configuración de normalización de video.
 */
export const VIDEO_PROCESSING_CONFIG = {
  outputExtension: ".mp4",
  outputMimeType: "video/mp4",

  videoCodec: "h264",
  videoEncoder: "libx264",
  audioCodec: "aac",

  pixelFormat: "yuv420p",

  maxWidth: 3840,
  maxHeight: 2160,
  maxFrameRate: 60,

  crf: 18,
  preset: "medium",

  fastStart: true,

  maxConcurrentJobs: 1
} as const;
