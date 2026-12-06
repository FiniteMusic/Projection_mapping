
import {
  SESSION_ROUTES,
  type PairSessionRequest,
  type PairSessionResponse,
  type SessionResponse,
  type OpenSessionsResponse
} from "@projection/shared";

import {
  authenticatedRequest
} from "./authenticated-api.service";

export async function pairSession(
  data: PairSessionRequest
): Promise<PairSessionResponse> {
  return authenticatedRequest<PairSessionResponse>(
    SESSION_ROUTES.pair,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    }
  );
}

export async function getSession(
  sessionId: string
): Promise<SessionResponse> {
  return authenticatedRequest<SessionResponse>(
    SESSION_ROUTES.byId(sessionId)
  );
}

export async function getOpenSessions():
  Promise<OpenSessionsResponse> {
  return authenticatedRequest<OpenSessionsResponse>(
    SESSION_ROUTES.active
  );
}

export async function endSession(
  sessionId: string
): Promise<SessionResponse> {
  return authenticatedRequest<SessionResponse>(
    SESSION_ROUTES.end(sessionId),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({})
    }
  );
}
