import nodemailer from "nodemailer";
import { logError, logInfo } from "./safeLogger.js";

const sendEmail = async (options) => {
    try {
        const transporter = nodemailer.createTransport({
            service: "gmail", // Assuming Gmail based on the "EMAIL_USER" domain
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
        });

        const mailOptions = {
            from: `"CareerMinds" <${process.env.EMAIL_USER}>`,
            to: options.email,
            subject: options.subject,
            html: options.html,
        };

        await transporter.sendMail(mailOptions);
        logInfo("email.sent", "email.send", options.requestId);
    } catch (error) {
        logError("email.send", error, options.requestId);
    }
};

export default sendEmail;
