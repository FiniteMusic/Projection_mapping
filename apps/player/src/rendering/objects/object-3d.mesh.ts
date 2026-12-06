
import * as THREE from "three";

import type {
  Geometry3D,
  ProjectionObject3D,
  ProjectionMode
} from "@projection/shared";

/**
 * Recurso gráfico de un objeto 3D.
 */
export interface Object3DMesh {
  mesh: THREE.Mesh;
  setMode: (mode: ProjectionMode) => void;
  dispose: () => void;
}

/**
 * Construye la geometría correspondiente
 * al contrato definido en Shared.
 */
export function createGeometry3D(
  geometry: Geometry3D
): THREE.BufferGeometry {
  switch (geometry.type) {
    case "box":
      return new THREE.BoxGeometry(
        geometry.width,
        geometry.height,
        geometry.depth
      );

    case "plane":
      return new THREE.PlaneGeometry(
        geometry.width,
        geometry.height
      );

    case "sphere":
      return new THREE.SphereGeometry(
        geometry.radius,
        32,
        24
      );

    case "cylinder":
      return new THREE.CylinderGeometry(
        geometry.radius,
        geometry.radius,
        geometry.height,
        32
      );

    case "cone":
      return new THREE.ConeGeometry(
        geometry.radius,
        geometry.height,
        32
      );

    default: {
      const exhaustive: never = geometry;

      throw new Error(
        `Unsupported geometry: ${JSON.stringify(exhaustive)}`
      );
    }
  }
}

/**
 * Construye un objeto tridimensional
 * a partir de sus datos persistidos.
 */
export function createObject3DMesh(
  object: ProjectionObject3D,
  mode: ProjectionMode
): Object3DMesh {
  const geometry = createGeometry3D(
    object.geometry
  );

  const projectionMaterial =
    new THREE.MeshBasicMaterial({
      color: object.material.color,
      opacity: object.material.opacity,
      transparent: object.material.opacity < 1,
      depthWrite: object.material.opacity === 1,
      side: THREE.DoubleSide
    });

  const calibrationMaterial =
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true
    });

  const mesh = new THREE.Mesh(
    geometry,
    projectionMaterial
  );

  mesh.name = object.name;

  mesh.userData.objectId = object.id;

  const { position, rotation, scale } =
    object.transform;

  mesh.position.set(
    position.x,
    position.y,
    position.z
  );

  mesh.rotation.set(
    rotation.x,
    rotation.y,
    rotation.z,
    "XYZ"
  );

  mesh.scale.set(
    scale.x,
    scale.y,
    scale.z
  );

  mesh.visible = object.visible;

  function setMode(
    nextMode: ProjectionMode
  ): void {
    mesh.material =
      nextMode === "calibration"
        ? calibrationMaterial
        : projectionMaterial;
  }

  setMode(mode);

  return {
    mesh,

    setMode,

    dispose(): void {
      mesh.removeFromParent();

      geometry.dispose();

      projectionMaterial.dispose();

      calibrationMaterial.dispose();
    }
  };
}
