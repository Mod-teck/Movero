"use strict";

/**
 * Validate request against a Zod schema.
 * Supports validating body, query, and params.
 *
 * @param {import('zod').ZodSchema} schema - Zod schema to validate against
 * @param {'body'|'query'|'params'} [source='body'] - Which request property to validate
 * @returns {import('express').RequestHandler}
 */
const validate = (schema, source = "body") => {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const isJson =
        req.headers["content-type"] === "application/json" ||
        req.path.startsWith("/api/");

      if (isJson) {
        const errorList = result.error?.issues || result.error?.errors || [];
        return res.status(400).json({
          success: false,
          errors: errorList.map((e) => ({
            field: e.path.join("."),
            message: e.message,
          })),
        });
      } else {
        const errorList = result.error?.issues || result.error?.errors || [];
        const firstError = errorList[0] || {};
        req.flashError = firstError.message || "Invalid input";
        return res.redirect("back");
      }
    }

    req[source] = result.data; // Keep backward compatibility for older controllers
    req.validated = result.data; // Introduce new standardized property
    next();
  };
};

module.exports = validate;
