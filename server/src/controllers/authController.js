import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  emailRequestSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} from "../validators/authValidator.js";
import sendEmail from "../utils/sendEmail.js";
import {
  clearOtpFields,
  issueOtpForUser,
  recordOtpAttempt,
} from "../services/authOtpService.js";
import {
  GENERIC_OTP_REQUEST_MESSAGE,
  OTP_TTL_MS,
  createOtpVerifier,
  generateOtp,
  verifyOtp as verifyOtpCode,
} from "../utils/otpSecurity.js";


// Generate JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

const parseRequest = (schema, body, res) => {
  const result = schema.safeParse(body);
  if (!result.success) {
    res.status(400).json({
      message: "Invalid request data.",
      errors: result.error.issues,
    });
    return null;
  }
  return result.data;
};

const sendGenericOtpResponse = (res) =>
  res.status(200).json({ message: GENERIC_OTP_REQUEST_MESSAGE });

// @route   POST /api/auth/register
export const registerUser = asyncHandler(async (req, res) => {
  const validatedData = parseRequest(registerSchema, req.body, res);
  if (!validatedData) return;

  const { name, email, password, educationLevel } = validatedData;

  const userExists = await User.findOne({ email });

  if (userExists) {
    const error = new Error("User already exists");
    error.statusCode = 400;
    error.isPublic = true;
    throw error;
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const otpIssuedAt = new Date();
  const otp = generateOtp();
  const otpVerifier = createOtpVerifier(otp, "email", email);

  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    educationLevel,
    otpVerifier,
    otpExpires: new Date(otpIssuedAt.getTime() + OTP_TTL_MS),
    otpAttempts: 0,
    otpLastIssuedAt: otpIssuedAt,
    otpIssuanceWindowStartedAt: otpIssuedAt,
    otpIssuanceCount: 0,
  });

  // Send Welcome & OTP Email
  const welcomeHTML = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background-color: #2563eb; padding: 32px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px;">Welcome to CareerMinds!</h1>
      </div>
      <div style="padding: 32px; background-color: #ffffff;">
        <p style="font-size: 16px; color: #334155; margin-bottom: 24px;">Hi ${name},</p>
        <p style="font-size: 16px; color: #334155; margin-bottom: 24px; line-height: 1.6;">
          Thank you for joining CareerMinds! Please verify your email address the following one-time password (OTP):
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <span style="display: inline-block; background-color: #f1f5f9; color: #0f172a; padding: 16px 32px; font-size: 32px; font-weight: bold; letter-spacing: 4px; border-radius: 8px; border: 2px dashed #cbd5e1;">
            ${otp}
          </span>
        </div>
        <p style="font-size: 14px; color: #64748b; margin-bottom: 24px; text-align: center;">
          This code will expire in 10 minutes. Please do not share this code with anyone.
        </p>
      </div>
      <div style="background-color: #f8fafc; padding: 24px; text-align: center; color: #64748b; font-size: 14px;">
        &copy; ${new Date().getFullYear()} CareerMinds Inc. All rights reserved.
      </div>
    </div>
  `;

  await sendEmail({
    email: user.email,
    subject: "Verify your CareerMinds Account 🚀",
    html: welcomeHTML,
    requestId: req.requestId,
  });

  res.status(201).json({
    message: "Registration successful. Please check your email for the OTP.",
    email: user.email,
  });
});

// @route   POST /api/auth/verify-otp
export const verifyOtp = asyncHandler(async (req, res) => {
  const data = parseRequest(verifyOtpSchema, req.body, res);
  if (!data) return;
  const { email, otp } = data;

  const existingUser = await User.findOne({ email });
  if (!existingUser) {
    return res.status(404).json({ message: "User not found." });
  }

  if (existingUser.isVerified) {
    return res.status(400).json({ message: "User is already verified." });
  }

  const user = await recordOtpAttempt(email, "email");
  if (!user || !verifyOtpCode({
    otp,
    purpose: "email",
    email,
    verifier: user.otpVerifier,
    legacyOtp: user.otp,
    expiresAt: user.otpExpires,
  })) {
    return res.status(400).json({ message: "Invalid or expired OTP." });
  }

  user.isVerified = true;
  clearOtpFields(user, "email");
  await user.save();

  // Issue token just like a login
  res.json({
    _id: user._id,
    name: user.name,
    email: user.email,
    token: generateToken(user._id),
  });
});

// @route   POST /api/auth/login
export const loginUser = asyncHandler(async (req, res) => {
  const data = parseRequest(loginSchema, req.body, res);
  if (!data) return;
  const { email, password } = data;

  const user = await User.findOne({ email });

  if (!user) {
    return res.status(400).json({ message: "Invalid credentials" });
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    return res.status(400).json({ message: "Invalid credentials" });
  }

  if (!user.isVerified) {
    // Technically we could resend the OTP here, but keeping it simple for now
    return res.status(403).json({ message: "Please verify your email before logging in." });
  }

  res.json({
    _id: user._id,
    name: user.name,
    email: user.email,
    token: generateToken(user._id),
  });
});

// @route   POST /api/auth/resend-otp
export const resendOtp = asyncHandler(async (req, res) => {
  const data = parseRequest(emailRequestSchema, req.body, res);
  if (!data) return;
  const { email } = data;

  const user = await User.findOne({ email });

  if (!user || user.isVerified) {
    return sendGenericOtpResponse(res);
  }

  const issuedOtp = await issueOtpForUser(user, "email");
  if (!issuedOtp) {
    return sendGenericOtpResponse(res);
  }
  const { otp } = issuedOtp;

  // Send New OTP Email
  const welcomeHTML = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background-color: #2563eb; padding: 32px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px;">Your New CareerMinds OTP!</h1>
      </div>
      <div style="padding: 32px; background-color: #ffffff;">
        <p style="font-size: 16px; color: #334155; margin-bottom: 24px;">Hi ${user.name},</p>
        <p style="font-size: 16px; color: #334155; margin-bottom: 24px; line-height: 1.6;">
          You requested a new one-time password (OTP) to verify your email address. Here it is:
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <span style="display: inline-block; background-color: #f1f5f9; color: #0f172a; padding: 16px 32px; font-size: 32px; font-weight: bold; letter-spacing: 4px; border-radius: 8px; border: 2px dashed #cbd5e1;">
            ${otp}
          </span>
        </div>
        <p style="font-size: 14px; color: #64748b; margin-bottom: 24px; text-align: center;">
          This code will expire in 10 minutes. Please do not share this code with anyone.
        </p>
      </div>
      <div style="background-color: #f8fafc; padding: 24px; text-align: center; color: #64748b; font-size: 14px;">
        &copy; ${new Date().getFullYear()} CareerMinds Inc. All rights reserved.
      </div>
    </div>
  `;

  await sendEmail({
    email: issuedOtp.user.email,
    subject: "Your New OTP for CareerMinds 🚀",
    html: welcomeHTML,
    requestId: req.requestId,
  });

  return sendGenericOtpResponse(res);
});

// @route   POST /api/auth/forgot-password
export const forgotPassword = asyncHandler(async (req, res) => {
  const data = parseRequest(emailRequestSchema, req.body, res);
  if (!data) return;
  const { email } = data;

  const user = await User.findOne({ email });

  if (!user) {
    return sendGenericOtpResponse(res);
  }

  const issuedOtp = await issueOtpForUser(user, "passwordReset");
  if (!issuedOtp) {
    return sendGenericOtpResponse(res);
  }
  const { otp: resetPasswordOtp } = issuedOtp;

  // Send Reset Password Email
  const resetPasswordHTML = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <div style="background-color: #ef4444; padding: 32px; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 24px;">Password Reset Request</h1>
      </div>
      <div style="padding: 32px; background-color: #ffffff;">
        <p style="font-size: 16px; color: #334155; margin-bottom: 24px;">Hi ${user.name},</p>
        <p style="font-size: 16px; color: #334155; margin-bottom: 24px; line-height: 1.6;">
          We received a request to reset your password. Use the following one-time password (OTP) to proceed:
        </p>
        <div style="text-align: center; margin: 32px 0;">
          <span style="display: inline-block; background-color: #f1f5f9; color: #0f172a; padding: 16px 32px; font-size: 32px; font-weight: bold; letter-spacing: 4px; border-radius: 8px; border: 2px dashed #cbd5e1;">
            ${resetPasswordOtp}
          </span>
        </div>
        <p style="font-size: 14px; color: #64748b; margin-bottom: 24px; text-align: center;">
          This code will expire in 10 minutes. If you did not request a password reset, please ignore this email.
        </p>
      </div>
      <div style="background-color: #f8fafc; padding: 24px; text-align: center; color: #64748b; font-size: 14px;">
        &copy; ${new Date().getFullYear()} CareerMinds Inc. All rights reserved.
      </div>
    </div>
  `;

  await sendEmail({
    email: issuedOtp.user.email,
    subject: "Reset Your CareerMinds Password 🔒",
    html: resetPasswordHTML,
    requestId: req.requestId,
  });

  return sendGenericOtpResponse(res);
});

// @route   POST /api/auth/reset-password
export const resetPassword = asyncHandler(async (req, res) => {
  const data = parseRequest(resetPasswordSchema, req.body, res);
  if (!data) return;
  const { email, otp, newPassword } = data;

  const existingUser = await User.findOne({ email });

  if (!existingUser) {
    return res.status(400).json({ message: "Invalid or expired OTP." });
  }

  const user = await recordOtpAttempt(email, "passwordReset");
  if (!user || !verifyOtpCode({
    otp,
    purpose: "passwordReset",
    email,
    verifier: user.resetPasswordOtpVerifier,
    legacyOtp: user.resetPasswordOtp,
    expiresAt: user.resetPasswordExpires,
  })) {
    return res.status(400).json({ message: "Invalid or expired OTP." });
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(newPassword, salt);

  // OTP valid, update password and clear reset fields
  user.password = hashedPassword;
  clearOtpFields(user, "passwordReset");
  await user.save();

  res.status(200).json({
    message: "Password reset successfully. You can now log in with your new password.",
  });
});
