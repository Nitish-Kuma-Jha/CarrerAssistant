const safeIdentifier = (value, pattern) =>
    typeof value === "string" && pattern.test(value) ? value : undefined;

const safeOperationPattern = /^[a-z][a-z0-9_.-]{0,63}$/;
const safeErrorCodePattern = /^[A-Z][A-Z0-9_]{0,31}$/;
const safeErrorNames = new Set([
    "AggregateError",
    "AI_APICallError",
    "APIError",
    "CastError",
    "Error",
    "MongoServerError",
    "MongooseError",
    "RangeError",
    "ReferenceError",
    "SyntaxError",
    "TypeError",
    "URIError",
    "ValidationError",
    "ZodError",
]);

const errorDetails = (error) => {
    const stack = typeof error?.stack === "string" ? error.stack.split("\n") : [];

    return {
        errorName: safeErrorNames.has(error?.name) ? error.name : "Error",
        errorCode: Number.isSafeInteger(error?.code)
            ? error.code
            : safeIdentifier(error?.code, safeErrorCodePattern),
        stackFrames: stack
            .slice(1, 9)
            .map((frame) => frame.trim())
            .filter((frame) => frame.startsWith("at ")),
    };
};

export const logInfo = (event, operation, requestId) => {
    console.info(JSON.stringify({
        level: "info",
        event: safeIdentifier(event, safeOperationPattern) || "event",
        operation: safeIdentifier(operation, safeOperationPattern) || "unknown",
        requestId: safeIdentifier(requestId, /^[a-f\d-]{36}$/i),
    }));
};

export const logError = (operation, error, requestId) => {
    console.error(JSON.stringify({
        level: "error",
        operation: safeIdentifier(operation, safeOperationPattern) || "unknown",
        requestId: safeIdentifier(requestId, /^[a-f\d-]{36}$/i),
        ...errorDetails(error),
    }));
};
