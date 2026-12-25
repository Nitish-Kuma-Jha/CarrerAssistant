import assert from "node:assert/strict";
import test from "node:test";
import User from "../src/models/User.js";
import { forgotPassword, resendOtp } from "../src/controllers/authController.js";
import {
    issueOtpForUser,
    recordOtpAttempt,
} from "../src/services/authOtpService.js";
import {
    GENERIC_OTP_REQUEST_MESSAGE,
    MAX_OTP_ATTEMPTS,
    OTP_ISSUANCE_COOLDOWN_MS,
    OTP_ISSUANCE_WINDOW_MS,
    createOtpVerifier,
    generateOtp,
    isOtpAttemptLimitReached,
    isOtpExpired,
    isOtpIssuanceAllowed,
    verifyOtp,
} from "../src/utils/otpSecurity.js";

const setTestSecret = (t) => {
    const previousSecret = process.env.OTP_SECRET;
    process.env.OTP_SECRET = "test-only-secret-that-is-at-least-32-bytes";
    t.after(() => {
        if (previousSecret === undefined) {
            delete process.env.OTP_SECRET;
        } else {
            process.env.OTP_SECRET = previousSecret;
        }
    });
};

const createResponse = () => ({
    statusCode: 200,
    body: null,
    status(statusCode) {
        this.statusCode = statusCode;
        return this;
    },
    json(body) {
        this.body = body;
        return this;
    },
});

test("generates six-digit OTPs and stores only purpose- and account-bound verifiers", (t) => {
    setTestSecret(t);
    const codes = Array.from({ length: 20 }, generateOtp);

    assert.ok(codes.every((otp) => /^\d{6}$/.test(otp)));

    const verifier = createOtpVerifier(codes[0], "email", "person@example.com");
    const expiresAt = new Date(Date.now() + 60_000);
    assert.notEqual(verifier, codes[0]);
    assert.equal(verifyOtp({
        otp: codes[0],
        purpose: "email",
        email: "person@example.com",
        verifier,
        expiresAt,
    }), true);
    assert.equal(verifyOtp({
        otp: codes[0],
        purpose: "passwordReset",
        email: "person@example.com",
        verifier,
        expiresAt,
    }), false);
    assert.equal(verifyOtp({
        otp: codes[0],
        purpose: "email",
        email: "other@example.com",
        verifier,
        expiresAt,
    }), false);
});

test("rejects expired OTPs and legacy OTPs without a valid expiry", (t) => {
    setTestSecret(t);
    const now = new Date("2026-12-25T12:00:00.000Z");
    const otp = "123456";
    const verifier = createOtpVerifier(otp, "email", "person@example.com");

    assert.equal(isOtpExpired(new Date(now.getTime()), now), true);
    assert.equal(isOtpExpired(undefined, now), true);
    assert.equal(verifyOtp({
        otp,
        purpose: "email",
        email: "person@example.com",
        verifier,
        expiresAt: new Date(now.getTime() - 1),
        now,
    }), false);
    assert.equal(verifyOtp({
        otp,
        purpose: "email",
        email: "person@example.com",
        legacyOtp: otp,
        expiresAt: new Date(now.getTime() + 1),
        now,
    }), true);
});

test("atomically counts invalid OTP attempts and refuses attempts after the limit", async (t) => {
    let attempts = 0;
    t.mock.method(User, "findOneAndUpdate", async (filter, update, options) => {
        assert.deepEqual(filter, {
            email: "person@example.com",
            $or: [
                { otpAttempts: { $exists: false } },
                { otpAttempts: { $lt: MAX_OTP_ATTEMPTS } },
            ],
            isVerified: false,
        });
        assert.deepEqual(update, { $inc: { otpAttempts: 1 } });
        assert.deepEqual(options, { new: true });

        if (attempts >= MAX_OTP_ATTEMPTS) return null;
        attempts += 1;
        return { otpAttempts: attempts };
    });

    for (let attempt = 1; attempt <= MAX_OTP_ATTEMPTS; attempt += 1) {
        assert.deepEqual(
            await recordOtpAttempt("person@example.com", "email"),
            { otpAttempts: attempt }
        );
    }

    assert.equal(isOtpAttemptLimitReached(attempts), true);
    assert.equal(await recordOtpAttempt("person@example.com", "email"), null);
    assert.equal(attempts, MAX_OTP_ATTEMPTS);
});

test("enforces per-account issuance cooldown and hourly limits", () => {
    const now = new Date("2026-12-25T12:00:00.000Z");
    const lastIssuedAt = new Date(now.getTime() - OTP_ISSUANCE_COOLDOWN_MS + 1);
    const windowStartedAt = new Date(now.getTime() - 10_000);

    assert.equal(isOtpIssuanceAllowed({
        lastIssuedAt,
        windowStartedAt,
        issuanceCount: 1,
    }, now), false);
    assert.equal(isOtpIssuanceAllowed({
        lastIssuedAt: new Date(now.getTime() - OTP_ISSUANCE_COOLDOWN_MS),
        windowStartedAt,
        issuanceCount: 3,
    }, now), false);
    assert.equal(isOtpIssuanceAllowed({
        lastIssuedAt: new Date(now.getTime() - OTP_ISSUANCE_COOLDOWN_MS),
        windowStartedAt: new Date(now.getTime() - OTP_ISSUANCE_WINDOW_MS),
        issuanceCount: 3,
    }, now), true);
});

test("applies atomic cooldown and issuance limits across OTP purposes", async (t) => {
    setTestSecret(t);
    const now = new Date("2026-12-25T12:00:00.000Z");
    const user = {
        _id: "0123456789abcdef01234567",
        email: "person@example.com",
    };
    let updateCall;

    t.mock.method(User, "findOneAndUpdate", async (...args) => {
        updateCall = args;
        return user;
    });

    const issued = await issueOtpForUser(user, "passwordReset", now);
    assert.match(issued.otp, /^\d{6}$/);

    const [filter, pipeline, options] = updateCall;
    assert.equal(filter._id, user._id);
    assert.ok(JSON.stringify(filter.$expr).includes("otpLastIssuedAt"));
    assert.ok(JSON.stringify(filter.$expr).includes("otpIssuanceWindowStartedAt"));
    assert.equal(pipeline[0].$set.resetPasswordOtp, null);
    assert.equal(pipeline[0].$set.otpLastIssuedAt, now);
    assert.ok(pipeline[0].$set.resetPasswordOtpVerifier);
    assert.deepEqual(options, { new: true });
});

test("forgot-password and resend return the same response for absent and ineligible accounts", async (t) => {
    let foundUser = null;
    t.mock.method(User, "findOne", async () => foundUser);

    const unknownForgotResponse = createResponse();
    await forgotPassword(
        { body: { email: "person@example.com" } },
        unknownForgotResponse,
        assert.fail
    );

    const unknownResendResponse = createResponse();
    await resendOtp(
        { body: { email: "person@example.com" } },
        unknownResendResponse,
        assert.fail
    );

    foundUser = {
        _id: "0123456789abcdef01234567",
        email: "person@example.com",
        name: "Person",
        isVerified: true,
    };
    const ineligibleResendResponse = createResponse();
    await resendOtp(
        { body: { email: "person@example.com" } },
        ineligibleResendResponse,
        assert.fail
    );

    assert.deepEqual(unknownForgotResponse.body, {
        message: GENERIC_OTP_REQUEST_MESSAGE,
    });
    assert.deepEqual(unknownResendResponse.body, unknownForgotResponse.body);
    assert.deepEqual(ineligibleResendResponse.body, unknownForgotResponse.body);
    assert.equal(unknownForgotResponse.statusCode, 200);
    assert.equal(unknownResendResponse.statusCode, 200);
    assert.equal(ineligibleResendResponse.statusCode, 200);
});

test("throttled recovery requests retain the same generic response", async (t) => {
    setTestSecret(t);
    let updateCalls = 0;
    t.mock.method(User, "findOne", async () => ({
        _id: "0123456789abcdef01234567",
        email: "person@example.com",
        name: "Person",
        isVerified: true,
    }));
    t.mock.method(User, "findOneAndUpdate", async () => {
        updateCalls += 1;
        return null;
    });

    const response = createResponse();
    await forgotPassword(
        { body: { email: "person@example.com" } },
        response,
        assert.fail
    );

    assert.equal(updateCalls, 1);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, {
        message: GENERIC_OTP_REQUEST_MESSAGE,
    });
});
