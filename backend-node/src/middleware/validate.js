import { ValidationError } from "../utils/errors.js";

function formatZodIssues(zodError, source) {
  return zodError.issues.map((issue) => ({
    loc: [source, ...issue.path],
    msg: issue.message,
    type: issue.code,
  }));
}

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(new ValidationError(formatZodIssues(parsed.error, "body")));
    }
    req.validatedBody = parsed.data;
    return next();
  };
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      return next(new ValidationError(formatZodIssues(parsed.error, "query")));
    }
    req.validatedQuery = parsed.data;
    return next();
  };
}

export function validateParams(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      return next(new ValidationError(formatZodIssues(parsed.error, "path")));
    }
    req.validatedParams = parsed.data;
    return next();
  };
}
