import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { logInfo } from "../utils/safeLogger.js";

export const generateAIResponse = async ({
  systemContext,
  messages,
  operation = "ai.generate",
  requestId,
}) => {
  logInfo("request.started", operation, requestId);

  const result = await generateText({
    model: google("gemini-3.6-flash"),
    system: systemContext,
    messages,
  });

  logInfo("request.completed", operation, requestId);

  return result.text;
};