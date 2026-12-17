import { NextResponse } from "next/server";
import { ZodError } from "zod";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: unknown[];

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: unknown[],
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function okList<T>(
  data: T[],
  pagination: { nextCursor: string | null; hasMore: boolean } = {
    nextCursor: null,
    hasMore: false,
  },
) {
  return NextResponse.json({ data, pagination }, { status: 200 });
}

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  details: unknown[] = [],
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        details,
      },
    },
    { status },
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof AppError) {
    return apiError(err.status, err.code, err.message, err.details ?? []);
  }
  if (err instanceof ZodError) {
    return apiError(
      422,
      "VALIDATION_ERROR",
      "Request validation failed.",
      err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    );
  }
  console.error("[API_ERROR]", err);
  return apiError(500, "INTERNAL_ERROR", "An unexpected server error occurred.");
}
