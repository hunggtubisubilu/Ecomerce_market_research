/**
 * Chuẩn hóa lỗi API theo contract TV4:
 * {"error": {"code": "...", "message": "...", "details": {}}}
 */
export class ApiError extends Error {
  constructor(statusCode, code, message, details = {}) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}

export function formatErrorPayload(err) {
  if (err instanceof ApiError) {
    return {
      statusCode: err.statusCode,
      body: {
        error: {
          code: err.code,
          message: err.message,
          details: err.details || {},
        },
      },
    }
  }

  return {
    statusCode: 500,
    body: {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Unexpected server error',
        details: {},
      },
    },
  }
}
