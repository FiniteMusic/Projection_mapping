
import * as THREE from "three";

import type {
  ProjectionObject3D,
  ProjectionMode
} from "@projection/shared";

import {
  createObject3DMesh,
  type Object3DMesh
} from "../objects/object-3d.mesh";

export interface Object3DScene {
  loadObjects: (
    objects: ProjectionObject3D[]
  ) => void;

  setMode: (
    mode: ProjectionMode
  ) => void;

  upsertObject: (
    object: ProjectionObject3D
  ) => void;

  removeObject: (
    objectId: string
  ) => boolean;

  transformObject: (
    objectId: string,
    transform: import("@projection/shared").Transform3D
  ) => boolean;

  dispose: () => void;
}

/**
 * Administra los objetos tridimensionales
 * presentes en la escena de proyección.
 */
export function createObject3DScene(
  scene: THREE.Scene
): Object3DScene {
  const group = new THREE.Group();

  group.name = "projection-objects-3d";

  scene.add(group);

  const objects =
    new Map<string, Object3DMesh>();

  let mode: ProjectionMode = "projection";

  function removeObject(
    objectId: string
  ): boolean {
    const resource = objects.get(objectId);

    if (!resource) {
      return false;
    }

    resource.dispose();

    objects.delete(objectId);

    return true;
  }

  function upsertObject(
    object: ProjectionObject3D
  ): void {
    const resource = createObject3DMesh(
      object,
      mode
    );

    removeObject(object.id);

    group.add(resource.mesh);

    objects.set(
      object.id,
      resource
    );
  }

  function transformObject(
    objectId: string,
    transform: import("@projection/shared").Transform3D
  ): boolean {
    const object = objects.get(objectId);
    if (!object) return false;
    const mesh = object.mesh;
    mesh.position.set(transform.position.x, transform.position.y, transform.position.z);
    mesh.rotation.set(transform.rotation.x, transform.rotation.y, transform.rotation.z, "XYZ");
    mesh.scale.set(transform.scale.x, transform.scale.y, transform.scale.z);
    return true;
  }

  function clearObjects(): void {
    for (const resource of objects.values()) {
      resource.dispose();
    }

    objects.clear();
  }

  function loadObjects(
    incomingObjects: ProjectionObject3D[]
  ): void {
    clearObjects();

    for (const object of incomingObjects) {
      upsertObject(object);
    }
  }

  function setMode(
    nextMode: ProjectionMode
  ): void {
    mode = nextMode;

    for (const resource of objects.values()) {
      resource.setMode(mode);
    }
  }

  function dispose(): void {
    clearObjects();

    group.removeFromParent();
  }

  return {
    loadObjects,
    setMode,
    upsertObject,
    removeObject,
    transformObject,
    dispose
  };
}
