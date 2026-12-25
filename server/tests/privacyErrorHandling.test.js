import assert from "node:assert/strict";
import test from "node:test";
import errorHandler from "../src/middlewares/errorMiddleware.js";
import requestIdMiddleware from "../src/middlewares/requestIdMiddleware.js";
import { logError, logInfo } from "../src/utils/safeLogger.js";

const createResponse = () => ({
    statusCode: 200,
    headers: {},
    body: null,
    set(name, value) {
        this.headers[name] = value;
        return this;
    },
    status(statusCode) {
        this.statusCode = statusCode;
        return this;
    },
    json(body) {
        this.body = body;
        return this;
    },
});

test("safe error logs keep correlation and diagnostics but omit private error text", (t) => {
    let output = "";
    t.mock.method(console, "error", (line) => {
        output = line;
    });

    const error = new Error(
        "private conversation, password=hunter2, token=eyJhbGciOi.test, otp=123456"
    );
    error.code = 11000;
    logError("ai.mentor", error, "123e4567-e89b-12d3-a456-426614174000");

    assert.match(output, /ai\.mentor/);
    assert.match(output, /123e4567-e89b-12d3-a456-426614174000/);
    assert.match(output, /11000/);
    assert.doesNotMatch(output, /private conversation|hunter2|eyJhbGciOi|123456/);
});

test("AI operation logs contain only event, operation, and request ID", (t) => {
    let output = "";
    t.mock.method(console, "info", (line) => {
        output = line;
    });

    logInfo(
        "request.started",
        "ai.mentor-chat",
        "123e4567-e89b-12d3-a456-426614174000"
    );

    assert.deepEqual(JSON.parse(output), {
        level: "info",
        event: "request.started",
        operation: "ai.mentor-chat",
        requestId: "123e4567-e89b-12d3-a456-426614174000",
    });
});

test("request ID middleware attaches a server-generated ID to request and response", () => {
    const req = {};
    const res = createResponse();
    let nextCalls = 0;

    requestIdMiddleware(req, res, () => {
        nextCalls += 1;
    });

    assert.match(req.requestId, /^[\da-f-]{36}$/i);
    assert.equal(res.headers["X-Request-ID"], req.requestId);
    assert.equal(nextCalls, 1);
});

test("unexpected server errors return a generic message and retain safe diagnostics", (t) => {
    let logLine = "";
    t.mock.method(console, "error", (line) => {
        logLine = line;
    });
    const res = createResponse();
    const error = new Error("Mongo connection string contains private credentials");

    errorHandler(error, {
        requestId: "123e4567-e89b-12d3-a456-426614174000",
    }, res, () => {});

    assert.equal(res.statusCode, 500);
    assert.deepEqual(res.body, {
        success: false,
        message: "Internal Server Error",
    });
    assert.match(logLine, /http\.unhandled/);
    assert.doesNotMatch(logLine, /private credentials|Mongo connection string/);
});

test("explicit public client errors preserve their status and message", (t) => {
    t.mock.method(console, "error", () => {});
    const res = createResponse();
    const error = new Error("Invalid old password");
    error.statusCode = 401;
    error.isPublic = true;

    errorHandler(error, {}, res, () => {});

    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, {
        success: false,
        message: "Invalid old password",
    });
});
