import { once } from "node:events";
import { logError, logInfo } from "./safeLogger.js";

export const startServer = async ({
  app,
  connectDB,
  disconnectDB,
  port = 5000,
  processRef = process,
}) => {
  await connectDB();

  let server;
  try {
    server = app.listen(port);
    await once(server, "listening");
  } catch (error) {
    server?.close(() => {});
    try {
      await disconnectDB();
    } catch (disconnectError) {
      logError("database.disconnect", disconnectError);
    }
    throw error;
  }

  logInfo("server.listening", "server.startup");

  let shutdownPromise;
  const signalHandlers = new Map();
  const removeSignalHandlers = () => {
    for (const [signal, handler] of signalHandlers) {
      processRef.off(signal, handler);
    }
  };

  const shutdown = (signal = "manual") => {
    if (shutdownPromise) return shutdownPromise;

    logInfo("server.shutdown.started", "server.shutdown");
    shutdownPromise = new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    })
      .then(() => disconnectDB())
      .then(() => {
        logInfo("server.shutdown.completed", "server.shutdown");
      })
      .catch((error) => {
        logError("server.shutdown", error);
        throw error;
      })
      .finally(removeSignalHandlers);

    return shutdownPromise;
  };

  for (const signal of ["SIGINT", "SIGTERM"]) {
    const handler = () => {
      void shutdown(signal).catch(() => {
        processRef.exitCode = 1;
      });
    };
    signalHandlers.set(signal, handler);
    processRef.on(signal, handler);
  }

  return { server, shutdown };
};
