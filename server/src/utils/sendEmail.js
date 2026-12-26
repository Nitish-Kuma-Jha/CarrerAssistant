
import nodemailer from "nodemailer";
import { logError, logInfo } from "./safeLogger.js";

const sendEmail = async (options) => {
    try {
        const port = Number(process.env.EMAIL_PORT || 587);

        const transporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST || "smtp.gmail.com",
            port,
            secure: port === 465,
            requireTLS: port === 587,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
            connectionTimeout: 15000,
            greetingTimeout: 15000,
            socketTimeout: 30000,
        });

        const mailOptions = {
            from: process.env.EMAIL_FROM || `"CareerMinds" <${process.env.EMAIL_USER}>`,
            to: options.email,
            subject: options.subject,
            html: options.html,
        };

        const info = await transporter.sendMail(mailOptions);

        logInfo("email.sent", "email.send", options.requestId);

        return info;

    } catch (error) {
        logError("email.send", error, options.requestId);

        // Important: Let the controller know that email sending failed.
        throw error;
    }
};

export default sendEmail;
