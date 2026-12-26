
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import morgan from "morgan";

import authRoutes from "./routes/authRoutes.js";
import testRoutes from "./routes/testRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import assessmentRoutes from "./routes/assessmentRoutes.js";
import roadmapRoutes from "./routes/roadmapRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import careerRoutes from "./routes/careerRoutes.js";
import resumeRoutes from "./routes/resumeRoutes.js";
import portfolioRoutes from "./routes/portfolioRoutes.js";

import errorHandler from "./middlewares/errorMiddleware.js";
import requestIdMiddleware from "./middlewares/requestIdMiddleware.js";

const app = express();

// Render reverse proxy
app.set("trust proxy", 1);

app.use(requestIdMiddleware);

// CORS configuration
const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ||
  "http://localhost:5173,http://127.0.0.1:5173"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

console.log("Allowed CORS origins:", allowedOrigins);

app.use(
  cors({
    origin: (origin, callback) => {
      console.log("Incoming origin:", origin);

      // Allow requests without an Origin header
      if (!origin) {
        return callback(null, true);
      }

      const normalizedOrigin = origin.replace(/\/+$/, "");

      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      console.error("Blocked CORS origin:", origin);

      // Do not throw an unhandled server error
      return callback(null, false);
    },

    credentials: true,

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS"
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization"
    ],

    exposedHeaders: ["X-Request-ID"]
  })
);

// Security
app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin"
    }
  })
);

// Logging
if (process.env.NODE_ENV !== "production") {
  morgan.token("request-id", (req) => req.requestId || "-");

  app.use(
    morgan(":method :status :response-time ms request_id=:request-id")
  );
}

// General rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 2000
});

app.use(limiter);

// Authentication rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many login attempts from this IP, please try again after 15 minutes."
});

// Body parser
app.use(express.json());

// API routes
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/test", testRoutes);
app.use("/api/users", userRoutes);
app.use("/api/assessment", assessmentRoutes);
app.use("/api/roadmap", roadmapRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/careers", careerRoutes);
app.use("/api/resume", resumeRoutes);
app.use("/api/portfolio", portfolioRoutes);

// Health check
app.get("/", (req, res) => {
  res.status(200).send("Career Mind API Running 🚀");
});

// Error handler
app.use(errorHandler);

export default app;
