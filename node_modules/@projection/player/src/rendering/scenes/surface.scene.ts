
import * as THREE from "three";

import {
  type Quad,
  type Surface,
  type ProjectionMode
} from "@projection/shared";

import {
  ProjectionSurfaceMesh
} from "../surfaces/surface.mesh";

import {
  CalibrationMesh
} from "../surfaces/calibration.mesh";

interface SurfaceRenderEntry {
  projection: ProjectionSurfaceMesh;
  calibration: CalibrationMesh;
  visible: boolean;
}

export interface SurfaceScene {
  loadSurfaces: (surfaces: Surface[]) => void;

  updateSurface: (
    surfaceId: string,
    corners: Quad
  ) => boolean;

  setSurfaceTexture: (
    surfaceId: string,
    texture: THREE.Texture | null,
    cleanup?: () => void
  ) => boolean;

  setMode: (mode: ProjectionMode) => void;

  getMode: () => ProjectionMode;

  dispose: () => void;
}

export function createSurfaceScene(
  scene: THREE.Scene
): SurfaceScene {
  const surfaceMeshes =
    new Map<string, SurfaceRenderEntry>();

  let currentMode: ProjectionMode = "projection";

  function applyVisibility(
    entry: SurfaceRenderEntry
  ): void {
    entry.projection.setVisible(
      entry.visible && currentMode === "projection"
    );

    entry.calibration.setVisible(
      entry.visible && currentMode === "calibration"
    );
  }

  function clearSurfaces(): void {
    for (const entry of surfaceMeshes.values()) {
      scene.remove(entry.projection.getMesh());
      scene.remove(entry.calibration.getObject());

      entry.projection.dispose();
      entry.calibration.dispose();
    }

    surfaceMeshes.clear();
  }

  return {
    loadSurfaces(surfaces: Surface[]): void {
      clearSurfaces();

      for (const surfaceData of surfaces) {
        const projection = new ProjectionSurfaceMesh(
          surfaceData.corners
        );

        const calibration = new CalibrationMesh(
          surfaceData.corners
        );

        projection.setOpacity(surfaceData.opacity);
        projection.setZIndex(surfaceData.zIndex);

        calibration.setOpacity(surfaceData.opacity);
        calibration.setZIndex(surfaceData.zIndex);

        const entry: SurfaceRenderEntry = {
          projection,
          calibration,
          visible: surfaceData.visible
        };

        applyVisibility(entry);

        scene.add(projection.getMesh());
        scene.add(calibration.getObject());

        surfaceMeshes.set(surfaceData.id, entry);
      }
    },

    updateSurface(
      surfaceId: string,
      corners: Quad
    ): boolean {
      const entry = surfaceMeshes.get(surfaceId);

      if (!entry) {
        return false;
      }

      entry.projection.updateCorners(corners);
      entry.calibration.updateCorners(corners);

      return true;
    },

    setSurfaceTexture(
      surfaceId: string,
      texture: THREE.Texture | null,
      cleanup?: () => void
    ): boolean {
      const entry = surfaceMeshes.get(surfaceId);

      if (!entry) {
        return false;
      }

      entry.projection.setTexture(texture, cleanup);

      return true;
    },

    setMode(mode: ProjectionMode): void {
      currentMode = mode;

      for (const entry of surfaceMeshes.values()) {
        applyVisibility(entry);
      }
    },

    getMode(): ProjectionMode {
      return currentMode;
    },

    dispose(): void {
      clearSurfaces();
    }
  };
}
