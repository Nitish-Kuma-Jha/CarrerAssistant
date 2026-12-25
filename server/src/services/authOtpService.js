import User from "../models/User.js";
import {
    MAX_OTP_ATTEMPTS,
    MAX_OTP_ISSUANCES_PER_HOUR,
    OTP_ISSUANCE_COOLDOWN_MS,
    OTP_ISSUANCE_WINDOW_MS,
    OTP_TTL_MS,
    createOtpVerifier,
    generateOtp,
} from "../utils/otpSecurity.js";

const otpFields = {
    email: {
        verifier: "otpVerifier",
        legacyOtp: "otp",
        expires: "otpExpires",
        attempts: "otpAttempts",
        lastIssuedAt: "otpLastIssuedAt",
        windowStartedAt: "otpIssuanceWindowStartedAt",
        issuanceCount: "otpIssuanceCount",
    },
    passwordReset: {
        verifier: "resetPasswordOtpVerifier",
        legacyOtp: "resetPasswordOtp",
        expires: "resetPasswordExpires",
        attempts: "resetPasswordOtpAttempts",
        lastIssuedAt: "otpLastIssuedAt",
        windowStartedAt: "otpIssuanceWindowStartedAt",
        issuanceCount: "otpIssuanceCount",
    },
};

const issueWindowExpired = (field, cutoff) => ({
    $or: [
        { $eq: [{ $ifNull: [`$${field}`, null] }, null] },
        { $lte: [`$${field}`, cutoff] },
    ],
});

export const issueOtpForUser = async (user, purpose, now = new Date()) => {
    const fields = otpFields[purpose];
    if (!fields) {
        throw new Error("Unsupported OTP purpose.");
    }

    const otp = generateOtp();
    const verifier = createOtpVerifier(otp, purpose, user.email);
    const cooldownCutoff = new Date(now.getTime() - OTP_ISSUANCE_COOLDOWN_MS);
    const windowCutoff = new Date(now.getTime() - OTP_ISSUANCE_WINDOW_MS);
    const resetWindow = issueWindowExpired(fields.windowStartedAt, windowCutoff);

    const filters = {
        _id: user._id,
        $expr: {
            $and: [
                issueWindowExpired(fields.lastIssuedAt, cooldownCutoff),
                {
                    $or: [
                        resetWindow,
                        {
                            $lt: [
                                { $ifNull: [`$${fields.issuanceCount}`, 0] },
                                MAX_OTP_ISSUANCES_PER_HOUR,
                            ],
                        },
                    ],
                },
            ],
        },
    };

    if (purpose === "email") {
        filters.isVerified = false;
    }

    const updatedUser = await User.findOneAndUpdate(
        filters,
        [
            {
                $set: {
                    [fields.verifier]: { $literal: verifier },
                    [fields.legacyOtp]: null,
                    [fields.expires]: new Date(now.getTime() + OTP_TTL_MS),
                    [fields.attempts]: 0,
                    [fields.lastIssuedAt]: now,
                    [fields.windowStartedAt]: {
                        $cond: [
                            resetWindow,
                            now,
                            `$${fields.windowStartedAt}`,
                        ],
                    },
                    [fields.issuanceCount]: {
                        $cond: [
                            resetWindow,
                            1,
                            {
                                $add: [
                                    { $ifNull: [`$${fields.issuanceCount}`, 0] },
                                    1,
                                ],
                            },
                        ],
                    },
                },
            },
        ],
        { new: true }
    );

    return updatedUser ? { otp, user: updatedUser } : null;
};

export const recordOtpAttempt = async (email, purpose) => {
    const fields = otpFields[purpose];
    if (!fields) {
        throw new Error("Unsupported OTP purpose.");
    }

    const filters = {
        email,
        $or: [
            { [fields.attempts]: { $exists: false } },
            { [fields.attempts]: { $lt: MAX_OTP_ATTEMPTS } },
        ],
    };

    if (purpose === "email") {
        filters.isVerified = false;
    }

    return User.findOneAndUpdate(
        filters,
        { $inc: { [fields.attempts]: 1 } },
        { new: true }
    );
};

export const clearOtpFields = (user, purpose) => {
    const fields = otpFields[purpose];
    if (!fields) {
        throw new Error("Unsupported OTP purpose.");
    }

    user[fields.verifier] = undefined;
    user[fields.legacyOtp] = undefined;
    user[fields.expires] = undefined;
    user[fields.attempts] = 0;
};
