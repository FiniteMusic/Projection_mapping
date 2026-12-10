
import * as THREE from "three";

import type {
  ExpoWebGLRenderingContext
} from "expo-gl";

import type {
  ProjectionObject3D
} from "@projection/shared";

import {
  createObject3DMesh,
  disposeObject3D,
  updateMeshVertex
} from "./object-3d.mesh";

export class MobileSceneRenderer {
  private readonly gl: ExpoWebGLRenderingContext;

  private readonly renderer: THREE.WebGLRenderer;

  private readonly scene: THREE.Scene;

  private readonly camera: THREE.PerspectiveCamera;

  private readonly objectsGroup: THREE.Group;

  private disposed = false;

  private readonly raycaster =
  new THREE.Raycaster();

    private readonly pointer =
    new THREE.Vector2();

    private readonly dragPlane =
    new THREE.Plane();

    private readonly dragOffset =
    new THREE.Vector3();

    private activeVertex: {
    group: THREE.Group;
    handle: THREE.Mesh;
    index: number;
    } | null = null;

    private readonly vertexDrafts =
    new Map<string, Map<number, THREE.Vector3>>();

  constructor(gl: ExpoWebGLRenderingContext) {
    this.gl = gl;

    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;

    // Adaptación del contexto gráfico nativo
    // a la interfaz que espera Three.js.
    const canvas = {
      width,
      height,
      clientWidth: width,
      clientHeight: height,
      style: {},
      addEventListener: () => {},
      removeEventListener: () => {},
      setAttribute: () => {},
      getContext: () => gl
    } as unknown as HTMLCanvasElement;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl as unknown as WebGL2RenderingContext,
      antialias: true,
      alpha: false
    });

    this.renderer.setPixelRatio(1);

    this.renderer.setSize(
      width,
      height,
      false
    );

    this.scene = new THREE.Scene();

    this.scene.background =
      new THREE.Color(0x1e293b);

    this.camera = new THREE.PerspectiveCamera(
      50,
      width / height,
      0.01,
      1000
    );

    this.camera.position.set(5, 4, 7);
    this.camera.lookAt(0, 0, 0);

    // Iluminación del viewport.
    const ambientLight = new THREE.AmbientLight(
      0xffffff,
      1.8
    );

    const directionalLight =
      new THREE.DirectionalLight(
        0xffffff,
        2.5
      );

    directionalLight.position.set(5, 8, 5);

    this.scene.add(
      ambientLight,
      directionalLight
    );

    // Referencias espaciales.
    const grid = new THREE.GridHelper(
      20,
      20,
      0x64748b,
      0x334155
    );

    grid.position.y = -0.5;

    this.scene.add(grid);

    const axes = new THREE.AxesHelper(2);

    this.scene.add(axes);

    // Contenedor de objetos del proyecto.
    this.objectsGroup = new THREE.Group();

    this.scene.add(this.objectsGroup);

    this.render();
  }

  
setObjects(
  objects: ProjectionObject3D[],
  selectedId: string | null
): void {
  if (this.disposed) return;

  this.activeVertex = null;

  // Eliminar borradores de objetos eliminados.
  for (const objectId of this.vertexDrafts.keys()) {
    if (!objects.some(object => object.id === objectId)) {
      this.vertexDrafts.delete(objectId);
    }
  }

  while (this.objectsGroup.children.length > 0) {
    disposeObject3D(
      this.objectsGroup.children[0]
    );
  }

  objects.forEach(object => {
    const group = createObject3DMesh(
      object,
      object.id === selectedId
    );

    const draft = this.vertexDrafts.get(object.id);

    if (draft) {
      draft.forEach((position, index) => {
        updateMeshVertex(
          group,
          index,
          position
        );
      });
    }

    this.objectsGroup.add(group);
  });

  this.render();
}


private updatePointer(
  x: number,
  y: number,
  width: number,
  height: number
): void {
  this.pointer.set(
    (x / width) * 2 - 1,
    -(y / height) * 2 + 1
  );

  this.raycaster.setFromCamera(
    this.pointer,
    this.camera
  );
}

/**
 * Selecciona el vértice más cercano
 * a la posición táctil.
 */
beginVertexDrag(
  x: number,
  y: number,
  width: number,
  height: number
): boolean {
  if (
    this.disposed ||
    width <= 0 ||
    height <= 0
  ) {
    return false;
  }

  this.endVertexDrag();

  this.scene.updateMatrixWorld(true);
  this.camera.updateMatrixWorld(true);

  let nearest: THREE.Mesh | null = null;

  let nearestDistance = 26;
  let nearestDepth = Infinity;

  for (const group of this.objectsGroup.children) {
    if (!group.visible) continue;

    for (const child of group.children) {
      if (
        !(child instanceof THREE.Mesh) ||
        child.userData.type !== "vertex"
      ) {
        continue;
      }

      const projected = child
        .getWorldPosition(new THREE.Vector3())
        .project(this.camera);

      if (
        projected.z < -1 ||
        projected.z > 1
      ) {
        continue;
      }

      const screenX =
        (projected.x + 1) * width / 2;

      const screenY =
        (1 - projected.y) * height / 2;

      const distance = Math.hypot(
        screenX - x,
        screenY - y
      );

      if (
        distance < nearestDistance ||
        (
          distance === nearestDistance &&
          projected.z < nearestDepth
        )
      ) {
        nearestDistance = distance;
        nearestDepth = projected.z;
        nearest = child;
      }
    }
  }

  if (
    !nearest ||
    !(nearest.parent instanceof THREE.Group)
  ) {
    return false;
  }

  const worldPosition =
    nearest.getWorldPosition(
      new THREE.Vector3()
    );

  const normal =
    this.camera.getWorldDirection(
      new THREE.Vector3()
    );

  this.dragPlane.setFromNormalAndCoplanarPoint(
    normal,
    worldPosition
  );

  this.updatePointer(x, y, width, height);

  const intersection =
    this.raycaster.ray.intersectPlane(
      this.dragPlane,
      new THREE.Vector3()
    );

  if (!intersection) return false;

  // Evita que el vértice salte al comenzar
  // el arrastre fuera de su centro.
  this.dragOffset
    .copy(worldPosition)
    .sub(intersection);

  this.activeVertex = {
    group: nearest.parent,
    handle: nearest,
    index: nearest.userData.vertexIndex
  };

 const material = nearest.material;

    if (material instanceof THREE.MeshBasicMaterial) {
    material.color.setHex(0xFBBF24);
    }

  this.render();

  return true;
}

/**
 * Convierte el movimiento táctil
 * en coordenadas tridimensionales.
 */
moveVertexDrag(
  x: number,
  y: number,
  width: number,
  height: number
): void {
  if (
    this.disposed ||
    !this.activeVertex ||
    width <= 0 ||
    height <= 0
  ) {
    return;
  }

  this.updatePointer(x, y, width, height);

  const intersection =
    this.raycaster.ray.intersectPlane(
      this.dragPlane,
      new THREE.Vector3()
    );

  if (!intersection) return;

  const { group, index } = this.activeVertex;

  intersection.add(this.dragOffset);

  const localPosition =
    group.worldToLocal(intersection);

  const updated = updateMeshVertex(
    group,
    index,
    localPosition
  );

  if (!updated) return;

  const objectId = group.userData.objectId as string;

  let draft = this.vertexDrafts.get(objectId);

  if (!draft) {
    draft = new Map();

    this.vertexDrafts.set(
      objectId,
      draft
    );
  }

  draft.set(
    index,
    localPosition.clone()
  );

  this.render();
}

/**
 * Finaliza la edición del vértice.
 */
endVertexDrag(): void {
  if (!this.activeVertex) return;

  const material = this.activeVertex.handle.material;

  if (material instanceof THREE.MeshBasicMaterial) {
    material.color.setHex(0xFFFFFF);
  }

  this.activeVertex = null;

  this.render();
}

/**
 * Descarta las deformaciones locales.
 */
resetVertices(
  objects: ProjectionObject3D[],
  selectedId: string | null
): void {
  this.vertexDrafts.clear();

  this.setObjects(
    objects,
    selectedId
  );
}



  render(): void {
    if (this.disposed) return;

    this.renderer.render(
      this.scene,
      this.camera
    );

    this.gl.endFrameEXP();
  }

  dispose(): void {
    if (this.disposed) return;

    this.disposed = true;
    this.activeVertex = null;
    this.vertexDrafts.clear();

    disposeObject3D(this.objectsGroup);

    this.scene.traverse(object => {
      if (
        object instanceof THREE.GridHelper ||
        object instanceof THREE.AxesHelper
      ) {
        object.geometry.dispose();

        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];

        materials.forEach(material => {
          material.dispose();
        });
      }
    });

    this.scene.clear();

    this.renderer.dispose();
  }
}
