/**
 * Domain error that maps 1:1 to the frontend's `ApiError` shape:
 * `{ code, message }` with an HTTP status. Codes mirror laundry-management-fe/src/mocks/repository.ts
 * (INVALID_CREDENTIALS, INVALID_PIN, VALIDATION, CONFLICT, NOT_FOUND, INSUFFICIENT_STOCK, …).
 */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: string, message: string, status = 400, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }

  static badRequest(code: string, message: string, details?: unknown): ApiError {
    return new ApiError(code, message, 400, details);
  }

  static validation(message: string, details?: unknown): ApiError {
    return new ApiError('VALIDATION', message, 422, details);
  }

  static unauthorized(code: string, message: string): ApiError {
    return new ApiError(code, message, 401);
  }

  static forbidden(message = 'You do not have access to this resource.'): ApiError {
    return new ApiError('FORBIDDEN', message, 403);
  }

  static notFound(code: string, message: string): ApiError {
    return new ApiError(code, message, 404);
  }

  static conflict(code: string, message: string): ApiError {
    return new ApiError(code, message, 409);
  }
}
