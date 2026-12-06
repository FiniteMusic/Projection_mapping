
import * as THREE from "three";

import {
  DEFAULT_PROJECTION_CAMERA_3D
} from "@projection/shared";

import type {
  ProjectionCamera3D
} from "@projection/shared";

export class ProjectionRenderer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly scene3D: THREE.Scene;

  private readonly camera3D:
    THREE.PerspectiveCamera;

  private hybridEnabled = false;  



  private camera:
  | THREE.PerspectiveCamera
  | THREE.OrthographicCamera;

  private animationFrameId: number | null = null;
  private lastFrameTime = 0;
  private fpsFrameCount = 0;
  private fpsElapsedTime = 0;
  private fpsElement: HTMLElement | null = null;
  private readonly resizeObserver: ResizeObserver;

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);


    this.scene3D = new THREE.Scene();

    this.scene3D.background =
      new THREE.Color(0x000000);

    this.camera3D = new THREE.PerspectiveCamera(
      DEFAULT_PROJECTION_CAMERA_3D.fieldOfView,
      1,
      DEFAULT_PROJECTION_CAMERA_3D.near,
      DEFAULT_PROJECTION_CAMERA_3D.far
    );

    this.configureCamera3D(
      DEFAULT_PROJECTION_CAMERA_3D
    );


    this.camera = new THREE.PerspectiveCamera(
      60,
      1,
      0.1,
      1000
    );

    this.camera.position.z = 5;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 2)
    );

    container.appendChild(this.renderer.domElement);

    this.fpsElement = document.createElement("div");
    this.fpsElement.className = "projection__fps";
    this.fpsElement.textContent = "FPS: --";

    container.appendChild(this.fpsElement);

    this.resizeObserver = new ResizeObserver(() => {
    this.resize(container);
  });

  this.resizeObserver.observe(container);

  this.resize(container);
  }


  public getScene3D(): THREE.Scene {
    return this.scene3D;
  }

  public configureCamera3D(
    config: ProjectionCamera3D
  ): void {
    this.camera3D.position.set(
      config.position.x,
      config.position.y,
      config.position.z
    );

    this.camera3D.rotation.set(
      config.rotation.x,
      config.rotation.y,
      config.rotation.z,
      "XYZ"
    );

    this.camera3D.fov = config.fieldOfView;

    this.camera3D.near = config.near;

    this.camera3D.far = config.far;

    this.camera3D.updateProjectionMatrix();
  }

  public enableHybridRendering(): void {
    this.hybridEnabled = true;

    this.useOrthographicCamera();

    this.scene.background = null;

    this.renderer.autoClear = false;
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

public getCamera():
  | THREE.PerspectiveCamera
  | THREE.OrthographicCamera {
  return this.camera;
}
 
public resize(container: HTMLElement): void {
  const width = container.clientWidth;
  const height = container.clientHeight;

  if (width === 0 || height === 0) {
    return;
  }

  this.renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 2)
  );

  if (
    this.camera instanceof THREE.PerspectiveCamera
  ) {
    this.camera.aspect = width / height;
  }

  this.camera.updateProjectionMatrix();

  this.camera3D.aspect = width / height;

  this.camera3D.updateProjectionMatrix();

  this.renderer.setSize(
    width,
    height,
    false
  );
}


  public start(
    update?: (deltaTime: number) => void
  ): void {
    if (this.animationFrameId !== null) return;

    this.lastFrameTime = performance.now();

    const animate = (time: number): void => {
      const deltaTime = Math.min(
        (time - this.lastFrameTime) / 1000,
        0.1
      );

      this.lastFrameTime = time;

      update?.(deltaTime);

        
      if (this.hybridEnabled) {
        this.renderer.clear(true, true, true);

        // Primera pasada: geometrías 3D.
        this.renderer.render(
          this.scene3D,
          this.camera3D
        );

        // Reiniciar profundidad sin borrar
        // los colores renderizados.
        this.renderer.clearDepth();

        // Segunda pasada: superficies 2D.
        this.renderer.render(
          this.scene,
          this.camera
        );

      } else {
        this.renderer.render(
          this.scene,
          this.camera
        );
      }


        this.fpsFrameCount++;
        this.fpsElapsedTime += deltaTime;

        if (this.fpsElapsedTime >= 1) {
        const fps = Math.round(
            this.fpsFrameCount / this.fpsElapsedTime
        );

        if (this.fpsElement) {
            this.fpsElement.textContent = `FPS: ${fps}`;
        }

        this.fpsFrameCount = 0;
        this.fpsElapsedTime = 0;
        }
    
      this.animationFrameId =
        requestAnimationFrame(animate);
    };

    this.animationFrameId =
      requestAnimationFrame(animate);
  }

  public stop(): void {
    if (this.animationFrameId === null) return;

    cancelAnimationFrame(this.animationFrameId);
    this.animationFrameId = null;
  }

  public dispose(): void {
  this.stop();

  this.resizeObserver.disconnect();

  this.renderer.dispose();
  this.renderer.domElement.remove();

  this.fpsElement?.remove();
  this.fpsElement = null;
}


  public useOrthographicCamera(): void {
  this.camera = new THREE.OrthographicCamera(
    0,
    1,
    1,
    0,
    -10,
    10
  );

  this.camera.position.z = 5;
}
}


