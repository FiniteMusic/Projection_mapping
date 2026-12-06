
import type {
  UUID,
  ISODateString
} from "./common.types.js";

import type {
  GEOMETRY_3D_TYPES
} from "../constants/projection-3d.constants.js";

/**
 * Vector cartesiano tridimensional.
 */
export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

/**
 * Transformación espacial de un objeto.
 */
export interface Transform3D {
  position: Vector3D;
  rotation: Vector3D;
  scale: Vector3D;
}

/**
 * Tipos de geometrías admitidas.
 */
export type Geometry3DType =
  (typeof GEOMETRY_3D_TYPES)[number];

/**
 * Cubo o prisma rectangular.
 */
export interface BoxGeometry3D {
  type: "box";
  width: number;
  height: number;
  depth: number;
}

/**
 * Superficie plana tridimensional.
 */
export interface PlaneGeometry3D {
  type: "plane";
  width: number;
  height: number;
}

/**
 * Esfera.
 */
export interface SphereGeometry3D {
  type: "sphere";
  radius: number;
}

/**
 * Cilindro.
 */
export interface CylinderGeometry3D {
  type: "cylinder";
  radius: number;
  height: number;
}

/**
 * Cono.
 */
export interface ConeGeometry3D {
  type: "cone";
  radius: number;
  height: number;
}

/**
 * Unión discriminada de geometrías.
 */
export type Geometry3D =
  | BoxGeometry3D
  | PlaneGeometry3D
  | SphereGeometry3D
  | CylinderGeometry3D
  | ConeGeometry3D;

/**
 * Apariencia de un objeto tridimensional.
 */
export interface Material3D {
  color: string;
  mediaId: UUID | null;
  opacity: number;
}

/**
 * Objeto tridimensional perteneciente
 * a un proyecto de proyección.
 */
export interface ProjectionObject3D {
  id: UUID;
  projectId: UUID;

  name: string;

  geometry: Geometry3D;
  transform: Transform3D;
  material: Material3D;

  visible: boolean;

  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/**
 * Configuración de la cámara virtual.
 */
export interface ProjectionCamera3D {
  position: Vector3D;
  rotation: Vector3D;

  fieldOfView: number;

  near: number;
  far: number;
}

/**
 * Solicitud de creación de un objeto.
 */
export interface CreateObject3DRequest {
  name: string;

  geometry?: Geometry3D;
  transform?: Transform3D;
  material?: Material3D;

  visible?: boolean;
}

/**
 * Solicitud de actualización de un objeto.
 */
export interface UpdateObject3DRequest {
  name?: string;

  geometry?: Geometry3D;
  transform?: Transform3D;
  material?: Material3D;

  visible?: boolean;
}

/**
 * Respuesta de un objeto tridimensional.
 */
export interface Object3DResponse {
  object: ProjectionObject3D;
}

/**
 * Respuesta de los objetos de un proyecto.
 */
export interface Object3DListResponse {
  objects: ProjectionObject3D[];
}

/**
 * Configuración espacial de un proyecto.
 */
export interface ProjectionScene3D {
  objects: ProjectionObject3D[];
  camera: ProjectionCamera3D;
}
