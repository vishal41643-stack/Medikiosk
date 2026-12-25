export class AppError extends Error {
  constructor(statusCode, detail, headers = {}) {
    super(typeof detail === "string" ? detail : JSON.stringify(detail));
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.detail = detail;
    this.headers = headers;
  }
}

export class BadRequestError extends AppError {
  constructor(detail = "Bad request") {
    super(400, detail);
  }
}

export class UnauthorizedError extends AppError {
  constructor(detail = "Authentication required", headers = {}) {
    super(401, detail, headers);
  }
}

export class ForbiddenError extends AppError {
  constructor(detail = "Forbidden") {
    super(403, detail);
  }
}

export class NotFoundError extends AppError {
  constructor(detail = "Resource not found") {
    super(404, detail);
  }
}

export class ConflictError extends AppError {
  constructor(detail = "Conflict") {
    super(409, detail);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(detail = "Payload too large") {
    super(413, detail);
  }
}

export class ValidationError extends AppError {
  constructor(detail = "Validation error") {
    super(422, detail);
  }
}

export class BadGatewayError extends AppError {
  constructor(detail = "Upstream service failed") {
    super(502, detail);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(detail = "Service unavailable") {
    super(503, detail);
  }
}
