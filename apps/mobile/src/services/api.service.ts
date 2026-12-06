
import { ApiError } from "./api-error";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL;

const DEFAULT_TIMEOUT_MS = 10_000;

if (!API_BASE_URL) {
  throw new Error(
    "EXPO_PUBLIC_API_URL is not configured"
  );
}

export interface ApiRequestOptions extends RequestInit {
  timeoutMs?: number;
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;

  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal: externalSignal,
    ...requestOptions
  } = options;

  const controller = new AbortController();

  let timedOut = false;

  const abortRequest = () => {
    controller.abort();
  };

  if (externalSignal?.aborted) {
    controller.abort();
  } else {
    externalSignal?.addEventListener(
      "abort",
      abortRequest
    );
  }

  const timeoutId =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : undefined;

  try {
    const response = await fetch(url, {
      ...requestOptions,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...requestOptions.headers
      }
    });

    if (!response.ok) {
      const errorBody = await response.text();

      let errorCode: string | undefined;

      try {
        const parsed = JSON.parse(errorBody);

        if (typeof parsed?.error === "string") {
          errorCode = parsed.error;
        }
      } catch {
        // La respuesta de error puede no ser JSON.
      }

      throw new ApiError(
        "HTTP",
        `API request failed: ${response.status}`,
        response.status,
        errorCode
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const body = await response.text();

    try {
      return JSON.parse(body) as T;
    } catch {
      throw new ApiError(
        "INVALID_RESPONSE",
        "Invalid JSON response",
        response.status
      );
    }

  } catch (error) {
    if (timedOut) {
      throw new ApiError(
        "TIMEOUT",
        "API request timed out"
      );
    }

    if (controller.signal.aborted) {
      throw new ApiError(
        "ABORTED",
        "API request aborted"
      );
    }

    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError(
      "NETWORK",
      "Unable to communicate with the server"
    );

  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }

    externalSignal?.removeEventListener(
      "abort",
      abortRequest
    );
  }
}
