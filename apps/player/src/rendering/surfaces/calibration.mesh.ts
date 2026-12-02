
import * as THREE from "three";
import type { Quad } from "@projection/shared";

const GRID_DIVISIONS = 10;
const GRID_COLOR = 0xffffff;
const CENTER_COLOR = 0xf2be63;
const BORDER_COLOR = 0x32c5f4;

export class CalibrationMesh {
  private readonly group = new THREE.Group();
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material = new THREE.LineBasicMaterial({
    color: 0xffffff,
    depthTest: false,
    depthWrite: false,
    transparent: true
  });

  private readonly line: THREE.LineSegments;
  private readonly lineColors: number[] = [];
  private readonly segmentCoordinates: number[] = [];

  constructor(corners: Quad) {
    this.line = new THREE.LineSegments(
      this.geometry,
      this.material
    );

    this.group.add(this.line);

    this.buildSegments();
    this.updateCorners(corners);
  }

  private addSegment(
    u1: number,
    v1: number,
    u2: number,
    v2: number,
    color: number
  ): void {
    this.segmentCoordinates.push(u1, v1, u2, v2);

    const rgb = new THREE.Color(color);

    this.lineColors.push(
      rgb.r, rgb.g, rgb.b,
      rgb.r, rgb.g, rgb.b
    );
  }

  private buildSegments(): void {
    for (let i = 0; i <= GRID_DIVISIONS; i++) {
      const t = i / GRID_DIVISIONS;
      const isCenter = i === GRID_DIVISIONS / 2;

      this.addSegment(
        t, 0,
        t, 1,
        isCenter ? CENTER_COLOR : GRID_COLOR
      );

      this.addSegment(
        0, t,
        1, t,
        isCenter ? CENTER_COLOR : GRID_COLOR
      );
    }

    this.addSegment(0, 0, 1, 0, BORDER_COLOR);
    this.addSegment(1, 0, 1, 1, BORDER_COLOR);
    this.addSegment(1, 1, 0, 1, BORDER_COLOR);
    this.addSegment(0, 1, 0, 0, BORDER_COLOR);

    const vertexCount = this.segmentCoordinates.length / 2;

    this.geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array(vertexCount * 3),
        3
      )
    );

    this.geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(
        this.lineColors,
        3
      )
    );

    this.material.vertexColors = true;
  }

  public getObject(): THREE.Group {
    return this.group;
  }

  public updateCorners(corners: Quad): void {
    const positions = this.geometry.getAttribute(
      "position"
    ) as THREE.BufferAttribute;

    const [tl, tr, br, bl] = corners;

    for (
      let i = 0;
      i < this.segmentCoordinates.length;
      i += 2
    ) {
      const u = this.segmentCoordinates[i];
      const v = this.segmentCoordinates[i + 1];

      const topX = tl.x * (1 - u) + tr.x * u;
      const topY = tl.y * (1 - u) + tr.y * u;

      const bottomX = bl.x * (1 - u) + br.x * u;
      const bottomY = bl.y * (1 - u) + br.y * u;

      const x = topX * (1 - v) + bottomX * v;
      const y = topY * (1 - v) + bottomY * v;

      positions.setXYZ(i / 2, x, 1 - y, 0.01);
    }

    positions.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public setOpacity(opacity: number): void {
    this.material.opacity = opacity;
  }

  public setZIndex(zIndex: number): void {
    this.line.renderOrder = zIndex;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
