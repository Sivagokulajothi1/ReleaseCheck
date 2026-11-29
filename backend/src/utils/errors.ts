import { GraphQLError } from 'graphql';

export type ErrorCode =
  | 'BAD_USER_INPUT'
  | 'NOT_FOUND'
  | 'INTERNAL_SERVER_ERROR'
  | 'DATABASE_ERROR'
  | 'CONFLICT';

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number,
    details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function badUserInput(message: string, details?: unknown): AppError {
  return new AppError('BAD_USER_INPUT', message, 400, details);
}

export function notFound(message: string): AppError {
  return new AppError('NOT_FOUND', message, 404);
}

export function conflict(message: string): AppError {
  return new AppError('CONFLICT', message, 409);
}

export function databaseError(
  message = 'A database error occurred while processing your request.'
): AppError {
  return new AppError('DATABASE_ERROR', message, 500);
}

export function internalServerError(
  message = 'An unexpected internal server error occurred.'
): AppError {
  return new AppError('INTERNAL_SERVER_ERROR', message, 500);
}

export function toGraphQLError(error: unknown): GraphQLError {
  if (error instanceof GraphQLError) {
    return error;
  }

  if (error instanceof AppError) {
    return new GraphQLError(error.message, {
      extensions: {
        code: error.code,
        http: { status: error.statusCode },
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    });
  }

  return new GraphQLError('An unexpected internal server error occurred.', {
    extensions: {
      code: 'INTERNAL_SERVER_ERROR',
      http: { status: 500 },
    },
  });
}
