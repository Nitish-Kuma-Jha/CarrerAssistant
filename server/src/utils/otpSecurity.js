import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const MAX_OTP_ATTEMPTS = 5;
export const OTP_ISSUANCE_COOLDOWN_MS = 60 * 1000;
export const MAX_OTP_ISSUANCES_PER_HOUR = 3;
export const OTP_ISSUANCE_WINDOW_MS = 60 * 60 * 1000;
export const GENERIC_OTP_REQUEST_MESSAGE =
    "If an account exists and is eligible, an OTP will be sent.";

export const generateOtp = () => randomInt(100000, 1000000).toString();

export const createOtpVerifier = (otp, purpose, email) => {
    const secret = process.env.OTP_SECRET;

    if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
        throw new Error("OTP_SECRET must be configured with at least 32 bytes.");
    }

    return createHmac("sha256", secret)
        .update(`${purpose}:${email.toLowerCase()}:${otp}`)
        .digest("hex");
};

const constantTimeStringEqual = (left, right) => {
    if (typeof left !== "string" || typeof right !== "string") {
        return false;
    }

    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);

    return leftBuffer.length === rightBuffer.length &&
        timingSafeEqual(leftBuffer, rightBuffer);
};

export const isOtpExpired = (expiresAt, now = new Date()) =>
    !(expiresAt instanceof Date) || expiresAt.getTime() <= now.getTime();

export const verifyOtp = ({
    otp,
    purpose,
    email,
    verifier,
    legacyOtp,
    expiresAt,
    now = new Date(),
}) => {
    if (!/^\d{6}$/.test(otp) || isOtpExpired(expiresAt, now)) {
        return false;
    }

    if (typeof verifier === "string") {
        return constantTimeStringEqual(
            createOtpVerifier(otp, purpose, email),
            verifier
        );
    }

    return constantTimeStringEqual(otp, legacyOtp);
};

export const isOtpAttemptLimitReached = (attempts = 0) =>
    attempts >= MAX_OTP_ATTEMPTS;

export const isOtpIssuanceAllowed = ({
    lastIssuedAt,
    windowStartedAt,
    issuanceCount = 0,
}, now = new Date()) => {
    const lastIssued = lastIssuedAt instanceof Date ? lastIssuedAt.getTime() : 0;
    const windowStarted = windowStartedAt instanceof Date
        ? windowStartedAt.getTime()
        : 0;
    const issuanceWindowExpired =
        !windowStarted || now.getTime() - windowStarted >= OTP_ISSUANCE_WINDOW_MS;

    return now.getTime() - lastIssued >= OTP_ISSUANCE_COOLDOWN_MS &&
        (issuanceWindowExpired || issuanceCount < MAX_OTP_ISSUANCES_PER_HOUR);
};
