
import type { ProjectionMode } from "@projection/shared";

const DEFAULT_PROJECTION_MODE: ProjectionMode = "projection";

const sessionModes = new Map<string, ProjectionMode>();

export function getProjectionMode(
  sessionId: string
): ProjectionMode {
  return sessionModes.get(sessionId) ?? DEFAULT_PROJECTION_MODE;
}

export function setProjectionMode(
  sessionId: string,
  mode: ProjectionMode
): void {
  sessionModes.set(sessionId, mode);
}

export function clearProjectionMode(
  sessionId: string
): void {
  sessionModes.delete(sessionId);
}
