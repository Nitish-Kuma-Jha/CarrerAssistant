import { z } from "zod";

const emailSchema = z.string().email("Invalid email format").transform((email) =>
  email.trim().toLowerCase()
);

const otpSchema = z.string().regex(/^\d{6}$/, "OTP must contain 6 digits");

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: emailSchema,
  password: z.string().min(6, "Password must be at least 6 characters"),
  educationLevel: z.string(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: otpSchema,
});

export const emailRequestSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  email: emailSchema,
  otp: otpSchema,
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});