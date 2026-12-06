
export type ApiErrorKind =
  | "HTTP"
  | "TIMEOUT"
  | "NETWORK"
  | "ABORTED"
  | "INVALID_RESPONSE";

export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
    public readonly status?: number,
    public readonly code?: string
  ) {
    super(message);

    this.name = "ApiError";
  }
}
