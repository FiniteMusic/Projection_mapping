
import * as THREE from "three";

import type {
  Geometry3D,
  ProjectionObject3D
} from "@projection/shared";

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
  }
}

/**
 * Obtiene los vértices geométricos únicos.
 * BoxGeometry duplica vértices para representar
 * normales y coordenadas UV independientes.
 */
export function getUniqueVertices(
  geometry: THREE.BufferGeometry
): THREE.Vector3[] {
  const position = geometry.getAttribute("position");

  const vertices = new Map<string, THREE.Vector3>();

  for (let i = 0; i < position.count; i++) {
    const vertex = new THREE.Vector3(
      position.getX(i),
      position.getY(i),
      position.getZ(i)
    );

    const key = [
      vertex.x.toFixed(6),
      vertex.y.toFixed(6),
      vertex.z.toFixed(6)
    ].join(":");

    if (!vertices.has(key)) {
      vertices.set(key, vertex);
    }
  }

  return Array.from(vertices.values());
}

export function createObject3DMesh(
  object: ProjectionObject3D,
  selected: boolean
): THREE.Group {
  const group = new THREE.Group();

  group.name = object.name;
  group.userData.objectId = object.id;

  const geometry = createGeometry3D(object.geometry);

  const material = new THREE.MeshStandardMaterial({
    color: object.material.color,
    opacity: object.material.opacity,
    transparent: object.material.opacity < 1,
    depthWrite: object.material.opacity === 1,
    roughness: 0.75,
    metalness: 0,
    side: THREE.DoubleSide
  });

  const mesh = new THREE.Mesh(geometry, material);

    mesh.userData.objectId = object.id;

    mesh.userData.vertexGroups =
    getVertexGroups(geometry);
  

  group.add(mesh);

  // Contornos de la geometría.
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry),
    new THREE.LineBasicMaterial({
      color: selected ? 0x60a5fa : 0x64748b
    })
  );

  group.add(edges);

  // Puntos de control para las geometrías
  // que editaremos inicialmente.
  if (
    selected &&
    (
      object.geometry.type === "box" ||
      object.geometry.type === "plane"
    )
  ) {
    const vertices = getUniqueVertices(geometry);

    vertices.forEach((vertex, index) => {
      const handle = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 12, 8),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          depthTest: false,
          depthWrite: false
        })
      );

      handle.position.copy(vertex);

      handle.renderOrder = 10;

      handle.userData = {
        type: "vertex",
        objectId: object.id,
        vertexIndex: index
      };

      group.add(handle);
    });
  }

  const { position, rotation, scale } =
    object.transform;

  group.position.set(
    position.x,
    position.y,
    position.z
  );

  group.rotation.set(
    rotation.x,
    rotation.y,
    rotation.z,
    "XYZ"
  );

  group.scale.set(
    scale.x,
    scale.y,
    scale.z
  );

  group.visible = object.visible;

  return group;
}

/**
 * Libera los recursos gráficos de un objeto.
 */
export function disposeObject3D(
  object: THREE.Object3D
): void {
  object.traverse(child => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.LineSegments
    ) {
      child.geometry.dispose();

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      materials.forEach(material => {
        material.dispose();
      });
    }
  });

  object.removeFromParent();
}


/**
 * Identifica los índices del BufferGeometry
 * que corresponden al mismo vértice espacial.
 */
export function getVertexGroups(
  geometry: THREE.BufferGeometry
): number[][] {
  const position = geometry.getAttribute("position");

  const groups = new Map<string, number[]>();

  for (let i = 0; i < position.count; i++) {
    const key = [
      position.getX(i).toFixed(6),
      position.getY(i).toFixed(6),
      position.getZ(i).toFixed(6)
    ].join(":");

    const indices = groups.get(key);

    if (indices) {
      indices.push(i);
    } else {
      groups.set(key, [i]);
    }
  }

  return Array.from(groups.values());
}

/**
 * Modifica un vértice y actualiza las caras,
 * contornos y puntos de control asociados.
 */
export function updateMeshVertex(
  group: THREE.Group,
  vertexIndex: number,
  nextPosition: THREE.Vector3
): boolean {
  const mesh = group.children.find(
    child =>
      child instanceof THREE.Mesh &&
      child.userData.type !== "vertex"
  ) as THREE.Mesh | undefined;

  if (!mesh) return false;

  const vertexGroups = mesh.userData.vertexGroups as
    number[][] | undefined;

  const indices = vertexGroups?.[vertexIndex];

  if (!indices) return false;

  const position =
    mesh.geometry.getAttribute("position");

  for (const index of indices) {
    position.setXYZ(
      index,
      nextPosition.x,
      nextPosition.y,
      nextPosition.z
    );
  }

  position.needsUpdate = true;

  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();

  const handle = group.children.find(
    child =>
      child.userData.type === "vertex" &&
      child.userData.vertexIndex === vertexIndex
  );

  handle?.position.copy(nextPosition);

  const edges = group.children.find(
    child => child instanceof THREE.LineSegments
  ) as THREE.LineSegments | undefined;

  if (edges) {
    edges.geometry.dispose();

    edges.geometry = new THREE.EdgesGeometry(
      mesh.geometry
    );
  }

  return true;
}
