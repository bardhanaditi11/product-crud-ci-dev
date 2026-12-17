const AppError = require("../utils/AppError");

// One JSON error format for the whole API. Internal details are logged, never sent to the client.
// Express recognises error middleware by its four parameters, so _next is required even though it is unused.
function errorMiddleware(err, req, res, _next) {
  let error = err;

  // Mongoose validation error
  if (error.name === "ValidationError") {
    const messages = Object.values(error.errors).map((item) => item.message);
    error = new AppError(messages.join(", "), 400);
  }

  // Invalid MongoDB ObjectId
  if (error.name === "CastError") {
    error = new AppError("Invalid resource ID", 400);
  }

  // Duplicate MongoDB key
  if (error.code === 11000) {
    error = new AppError("Duplicate field value", 409);
  }

  // Body-parser errors from express.json()
  if (error.type === "entity.parse.failed") {
    error = new AppError("Request body is not valid JSON", 400);
  }
  if (error.type === "entity.too.large") {
    error = new AppError("Request body is too large", 413);
  }

  const statusCode = error.statusCode || error.status || 500;
  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error("Unhandled error:", error);
  }

  res.status(statusCode).json({
    success: false,
    message: isServerError ? "Internal server error" : error.message,
  });
}

module.exports = errorMiddleware;
