
/**
 * Geometrías tridimensionales admitidas.
 */
export const GEOMETRY_3D_TYPES = [
  "box",
  "plane",
  "sphere",
  "cylinder",
  "cone"
] as const;

/**
 * Límites iniciales del espacio tridimensional.
 */
export const PROJECTION_3D_LIMITS = {
  minPosition: -1000,
  maxPosition: 1000,

  minRotation: -Math.PI * 2,
  maxRotation: Math.PI * 2,

  minScale: 0.001,
  maxScale: 100,

  minDimension: 0.001,
  maxDimension: 100,

  maxObjectsPerProject: 100,

  minFieldOfView: 1,
  maxFieldOfView: 179,

  minNearPlane: 0.001,
  maxFarPlane: 10000
} as const;

/**
 * Convenciones espaciales.
 */
export const COORDINATE_SYSTEM_3D = {
  handedness: "right",
  upAxis: "Y",
  positionUnit: "meters",
  rotationUnit: "radians",
  rotationOrder: "XYZ"
} as const;

/**
 * Transformación inicial de un objeto.
 */
export const DEFAULT_TRANSFORM_3D = {
  position: {
    x: 0,
    y: 0,
    z: 0
  },

  rotation: {
    x: 0,
    y: 0,
    z: 0
  },

  scale: {
    x: 1,
    y: 1,
    z: 1
  }
} as const;

/**
 * Geometría inicial.
 */
export const DEFAULT_GEOMETRY_3D = {
  type: "box",
  width: 1,
  height: 1,
  depth: 1
} as const;

/**
 * Apariencia inicial.
 */
export const DEFAULT_MATERIAL_3D = {
  color: "#FFFFFF",
  mediaId: null,
  opacity: 1
} as const;

/**
 * Cámara virtual inicial.
 *
 * No representa todavía una calibración
 * física del proyector.
 */
export const DEFAULT_PROJECTION_CAMERA_3D = {
  position: {
    x: 0,
    y: 0,
    z: 5
  },

  rotation: {
    x: 0,
    y: 0,
    z: 0
  },

  fieldOfView: 50,

  near: 0.01,
  far: 1000
} as const;
