
import { z } from "zod";

import {
  GEOMETRY_3D_TYPES,
  PROJECTION_3D_LIMITS,
  DEFAULT_TRANSFORM_3D,
  DEFAULT_GEOMETRY_3D,
  DEFAULT_MATERIAL_3D
} from "../constants/projection-3d.constants.js";

import type {
  Vector3D,
  Transform3D,
  Geometry3D,
  Material3D,
  ProjectionCamera3D
} from "../types/projection-3d.types.js";

/**
 * Nombre del objeto.
 */
export const object3DNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(100);

/**
 * Coordenadas de posición.
 */
const positionCoordinateSchema = z
  .number()
  .finite()
  .min(PROJECTION_3D_LIMITS.minPosition)
  .max(PROJECTION_3D_LIMITS.maxPosition);

/**
 * Coordenadas de rotación.
 */
const rotationCoordinateSchema = z
  .number()
  .finite()
  .min(PROJECTION_3D_LIMITS.minRotation)
  .max(PROJECTION_3D_LIMITS.maxRotation);

/**
 * Factores de escala.
 */
const scaleCoordinateSchema = z
  .number()
  .finite()
  .min(PROJECTION_3D_LIMITS.minScale)
  .max(PROJECTION_3D_LIMITS.maxScale);

/**
 * Vector de posición.
 */
export const position3DSchema = z.strictObject({
  x: positionCoordinateSchema,
  y: positionCoordinateSchema,
  z: positionCoordinateSchema
}) satisfies z.ZodType<Vector3D>;

/**
 * Vector de rotación.
 */
export const rotation3DSchema = z.strictObject({
  x: rotationCoordinateSchema,
  y: rotationCoordinateSchema,
  z: rotationCoordinateSchema
}) satisfies z.ZodType<Vector3D>;

/**
 * Vector de escala.
 */
export const scale3DSchema = z.strictObject({
  x: scaleCoordinateSchema,
  y: scaleCoordinateSchema,
  z: scaleCoordinateSchema
}) satisfies z.ZodType<Vector3D>;

/**
 * Transformación completa.
 */
export const transform3DSchema = z.strictObject({
  position: position3DSchema,
  rotation: rotation3DSchema,
  scale: scale3DSchema
}) satisfies z.ZodType<Transform3D>;

/**
 * Dimensiones geométricas.
 */
export const dimension3DSchema = z
  .number()
  .finite()
  .min(PROJECTION_3D_LIMITS.minDimension)
  .max(PROJECTION_3D_LIMITS.maxDimension);

/**
 * Tipos de geometrías.
 */
export const geometry3DTypeSchema =
  z.enum(GEOMETRY_3D_TYPES);

/**
 * Geometría rectangular.
 */
export const boxGeometry3DSchema = z.strictObject({
  type: z.literal("box"),
  width: dimension3DSchema,
  height: dimension3DSchema,
  depth: dimension3DSchema
});

/**
 * Geometría plana.
 */
export const planeGeometry3DSchema = z.strictObject({
  type: z.literal("plane"),
  width: dimension3DSchema,
  height: dimension3DSchema
});

/**
 * Geometría esférica.
 */
export const sphereGeometry3DSchema = z.strictObject({
  type: z.literal("sphere"),
  radius: dimension3DSchema
});

/**
 * Geometría cilíndrica.
 */
export const cylinderGeometry3DSchema = z.strictObject({
  type: z.literal("cylinder"),
  radius: dimension3DSchema,
  height: dimension3DSchema
});

/**
 * Geometría cónica.
 */
export const coneGeometry3DSchema = z.strictObject({
  type: z.literal("cone"),
  radius: dimension3DSchema,
  height: dimension3DSchema
});

/**
 * Unión discriminada de geometrías.
 */
export const geometry3DSchema = z.discriminatedUnion(
  "type",
  [
    boxGeometry3DSchema,
    planeGeometry3DSchema,
    sphereGeometry3DSchema,
    cylinderGeometry3DSchema,
    coneGeometry3DSchema
  ]
) satisfies z.ZodType<Geometry3D>;

/**
 * Material del objeto.
 */
export const material3DSchema = z.strictObject({
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),

  mediaId: z.uuid().nullable(),

  opacity: z.number().finite().min(0).max(1)
}) satisfies z.ZodType<Material3D>;

/**
 * Configuración de cámara.
 */
export const projectionCamera3DSchema = z
  .strictObject({
    position: position3DSchema,

    rotation: rotation3DSchema,

    fieldOfView: z
      .number()
      .finite()
      .min(PROJECTION_3D_LIMITS.minFieldOfView)
      .max(PROJECTION_3D_LIMITS.maxFieldOfView),

    near: z
      .number()
      .finite()
      .min(PROJECTION_3D_LIMITS.minNearPlane),

    far: z
      .number()
      .finite()
      .positive()
      .max(PROJECTION_3D_LIMITS.maxFarPlane)
  })
  .refine(
    data => data.far > data.near,
    {
      path: ["far"],
      message:
        "El plano lejano debe ser mayor al plano cercano."
    }
  ) satisfies z.ZodType<ProjectionCamera3D>;

/**
 * POST /api/projects/:projectId/objects-3d
 */
export const createObject3DRequestSchema =
  z.strictObject({
    name: object3DNameSchema,

    geometry: geometry3DSchema.default(
      () => ({ ...DEFAULT_GEOMETRY_3D })
    ),

    transform: transform3DSchema.default(
      () => ({
        position: {
          ...DEFAULT_TRANSFORM_3D.position
        },
        rotation: {
          ...DEFAULT_TRANSFORM_3D.rotation
        },
        scale: {
          ...DEFAULT_TRANSFORM_3D.scale
        }
      })
    ),

    material: material3DSchema.default(
      () => ({ ...DEFAULT_MATERIAL_3D })
    ),

    visible: z.boolean().default(true)
  });

/**
 * PATCH /api/objects-3d/:objectId
 */
export const updateObject3DRequestSchema = z
  .strictObject({
    name: object3DNameSchema.optional(),

    geometry: geometry3DSchema.optional(),

    transform: transform3DSchema.optional(),

    material: material3DSchema.optional(),

    visible: z.boolean().optional()
  })
  .refine(
    data => Object.values(data).some(
      value => value !== undefined
    ),
    "Debe proporcionar al menos un campo para actualizar."
  );
