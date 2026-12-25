import { logError } from "../utils/safeLogger.js";

const errorHandler = (err, req, res, next) => {
  logError("http.unhandled", err, req.requestId);

  const errorStatus = Number.isInteger(err.statusCode) &&
    err.statusCode >= 400 && err.statusCode <= 599
    ? err.statusCode
    : undefined;
  const responseStatus = res.statusCode >= 400 ? res.statusCode : undefined;
  const statusCode = errorStatus || responseStatus || 500;
  const isPublicError = err.isPublic === true;

  res.status(statusCode).json({
    success: false,
    message: isPublicError ? err.message : (
      statusCode >= 500 ? "Internal Server Error" : "Request failed"
    ),
  });
};

export default errorHandler;