
import {
  describe,
  expect,
  it
} from "vitest";

import {
  API_PREFIX,
  DEFAULT_PROJECTION_CANVAS,
  type Project
} from "@projection/shared";

describe("Mobile integration with Shared", () => {
  it("imports the shared API prefix correctly", () => {
    expect(API_PREFIX).toBe("/api");
  });

  it("imports the default projection canvas correctly", () => {
    expect(DEFAULT_PROJECTION_CANVAS).toEqual({
      width: 1280,
      height: 720
    });
  });

  it("supports the shared project identifier type", () => {
    const projectId: Project["id"] = "test-project-id";

    expect(typeof projectId).toBe("string");
    expect(projectId).toBe("test-project-id");
  });
});
