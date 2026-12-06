
import {
  describe,
  expect,
  it
} from "vitest";

import {
  DEFAULT_TRANSFORM_3D,
  DEFAULT_PROJECTION_CAMERA_3D,
  DEFAULT_GEOMETRY_3D,
  DEFAULT_MATERIAL_3D,

  PROJECTION_3D_LIMITS,

  position3DSchema,
  rotation3DSchema,
  scale3DSchema,
  transform3DSchema,

  geometry3DSchema,
  material3DSchema,

  projectionCamera3DSchema,

  createObject3DRequestSchema,
  updateObject3DRequestSchema,

  PROJECT_ROUTES,
  OBJECT_3D_ROUTES
} from "../src/index.js";

describe("Projection Mapping 3D", () => {

  describe("Position", () => {

    it("accepts the origin", () => {
      expect(
        position3DSchema.safeParse({
          x: 0,
          y: 0,
          z: 0
        }).success
      ).toBe(true);
    });

    it("accepts negative coordinates", () => {
      expect(
        position3DSchema.safeParse({
          x: -5,
          y: -2,
          z: -10
        }).success
      ).toBe(true);
    });

    it("rejects infinite coordinates", () => {
      expect(
        position3DSchema.safeParse({
          x: Infinity,
          y: 0,
          z: 0
        }).success
      ).toBe(false);
    });

    it("rejects positions outside limits", () => {
      expect(
        position3DSchema.safeParse({
          x: PROJECTION_3D_LIMITS.maxPosition + 1,
          y: 0,
          z: 0
        }).success
      ).toBe(false);
    });

  });

  describe("Rotation", () => {

    it("accepts radians", () => {
      expect(
        rotation3DSchema.safeParse({
          x: Math.PI,
          y: Math.PI / 2,
          z: 0
        }).success
      ).toBe(true);
    });

    it("rejects excessive rotations", () => {
      expect(
        rotation3DSchema.safeParse({
          x: Math.PI * 3,
          y: 0,
          z: 0
        }).success
      ).toBe(false);
    });

  });

  describe("Scale", () => {

    it("accepts non-uniform scale", () => {
      expect(
        scale3DSchema.safeParse({
          x: 1,
          y: 2,
          z: 0.5
        }).success
      ).toBe(true);
    });

    it.each([0, -1, Infinity])(
      "rejects invalid scale %s",
      value => {
        expect(
          scale3DSchema.safeParse({
            x: value,
            y: 1,
            z: 1
          }).success
        ).toBe(false);
      }
    );

  });

  describe("Transform", () => {

    it("accepts the default transform", () => {
      expect(
        transform3DSchema.safeParse(
          DEFAULT_TRANSFORM_3D
        ).success
      ).toBe(true);
    });

    it("rejects incomplete transforms", () => {
      expect(
        transform3DSchema.safeParse({
          position: { x: 0, y: 0, z: 0 }
        }).success
      ).toBe(false);
    });

  });

  describe("Geometry", () => {

    it.each([
      {
        type: "box",
        width: 1,
        height: 1,
        depth: 1
      },
      {
        type: "plane",
        width: 2,
        height: 1
      },
      {
        type: "sphere",
        radius: 0.5
      },
      {
        type: "cylinder",
        radius: 0.5,
        height: 2
      },
      {
        type: "cone",
        radius: 0.5,
        height: 2
      }
    ])("accepts geometry $type", geometry => {
      expect(
        geometry3DSchema.safeParse(
          geometry
        ).success
      ).toBe(true);
    });

    it("rejects unknown geometry types", () => {
      expect(
        geometry3DSchema.safeParse({
          type: "unknown"
        }).success
      ).toBe(false);
    });

    it("rejects negative dimensions", () => {
      expect(
        geometry3DSchema.safeParse({
          type: "box",
          width: -1,
          height: 1,
          depth: 1
        }).success
      ).toBe(false);
    });

    it("rejects zero radius", () => {
      expect(
        geometry3DSchema.safeParse({
          type: "sphere",
          radius: 0
        }).success
      ).toBe(false);
    });

    it("rejects missing geometry properties", () => {
      expect(
        geometry3DSchema.safeParse({
          type: "box",
          width: 1
        }).success
      ).toBe(false);
    });

    it("rejects incompatible properties", () => {
      expect(
        geometry3DSchema.safeParse({
          type: "sphere",
          radius: 1,
          depth: 1
        }).success
      ).toBe(false);
    });

  });

  describe("Material", () => {

    it("accepts the default material", () => {
      expect(
        material3DSchema.safeParse(
          DEFAULT_MATERIAL_3D
        ).success
      ).toBe(true);
    });

    it("rejects invalid colors", () => {
      expect(
        material3DSchema.safeParse({
          ...DEFAULT_MATERIAL_3D,
          color: "invalid"
        }).success
      ).toBe(false);
    });

    it("rejects opacity greater than one", () => {
      expect(
        material3DSchema.safeParse({
          ...DEFAULT_MATERIAL_3D,
          opacity: 1.5
        }).success
      ).toBe(false);
    });

    it("rejects invalid media identifiers", () => {
      expect(
        material3DSchema.safeParse({
          ...DEFAULT_MATERIAL_3D,
          mediaId: "invalid"
        }).success
      ).toBe(false);
    });

  });

  describe("Projection camera", () => {

    it("accepts the default camera", () => {
      expect(
        projectionCamera3DSchema.safeParse(
          DEFAULT_PROJECTION_CAMERA_3D
        ).success
      ).toBe(true);
    });

    it("rejects invalid field of view", () => {
      expect(
        projectionCamera3DSchema.safeParse({
          ...DEFAULT_PROJECTION_CAMERA_3D,
          fieldOfView: 180
        }).success
      ).toBe(false);
    });

    it("rejects invalid clipping planes", () => {
      expect(
        projectionCamera3DSchema.safeParse({
          ...DEFAULT_PROJECTION_CAMERA_3D,
          near: 10,
          far: 5
        }).success
      ).toBe(false);
    });

  });

  describe("Create object", () => {

    it("creates an object using default values", () => {
      const object =
        createObject3DRequestSchema.parse({
          name: "Cubo"
        });

      expect(object.geometry)
        .toEqual(DEFAULT_GEOMETRY_3D);

      expect(object.transform)
        .toEqual(DEFAULT_TRANSFORM_3D);

      expect(object.material)
        .toEqual(DEFAULT_MATERIAL_3D);

      expect(object.visible).toBe(true);
    });

    it("creates independent default transforms", () => {
      const first =
        createObject3DRequestSchema.parse({
          name: "Primero"
        });

      const second =
        createObject3DRequestSchema.parse({
          name: "Segundo"
        });

      first.transform.position.x = 5;

      expect(second.transform.position.x)
        .toBe(0);
    });

    it("rejects empty names", () => {
      expect(
        createObject3DRequestSchema.safeParse({
          name: " "
        }).success
      ).toBe(false);
    });

    it("rejects client-defined project identifiers", () => {
      expect(
        createObject3DRequestSchema.safeParse({
          name: "Cubo",
          projectId: "invalid"
        }).success
      ).toBe(false);
    });

  });

  describe("Update object", () => {

    it("accepts visibility changes", () => {
      expect(
        updateObject3DRequestSchema.safeParse({
          visible: false
        }).success
      ).toBe(true);
    });

    it("accepts transform updates", () => {
      expect(
        updateObject3DRequestSchema.safeParse({
          transform: DEFAULT_TRANSFORM_3D
        }).success
      ).toBe(true);
    });

    it("rejects empty updates", () => {
      expect(
        updateObject3DRequestSchema.safeParse({})
          .success
      ).toBe(false);
    });

    it("rejects undefined-only updates", () => {
      expect(
        updateObject3DRequestSchema.safeParse({
          name: undefined
        }).success
      ).toBe(false);
    });

    it("rejects changes to object identity", () => {
      expect(
        updateObject3DRequestSchema.safeParse({
          id: "another-id"
        }).success
      ).toBe(false);
    });

  });

  describe("REST routes", () => {

    it("generates the project object route", () => {
      expect(
        PROJECT_ROUTES.objects3D("project-id")
      ).toBe(
        "/api/projects/project-id/objects-3d"
      );
    });

    it("generates the individual object route", () => {
      expect(
        OBJECT_3D_ROUTES.byId("object-id")
      ).toBe(
        "/api/objects-3d/object-id"
      );
    });

  });

});
