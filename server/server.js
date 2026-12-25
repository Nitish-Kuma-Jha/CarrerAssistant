import { loadApp } from "./src/config/loadApp.js";
import connectDB, { disconnectDB } from "./src/config/db.js";
import { startServer } from "./src/utils/serverStartup.js";
import { logError } from "./src/utils/safeLogger.js";

const main = async () => {
  try {
    const app = await loadApp();
    await startServer({
      app,
      connectDB,
      disconnectDB,
      port: process.env.PORT || 5000,
    });
  } catch (error) {
    logError("server.startup", error);
    process.exitCode = 1;
  }
};

void main();