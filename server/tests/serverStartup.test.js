import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { loadApp } from "../src/config/loadApp.js";
import { startServer } from "../src/utils/serverStartup.js";

const createServerApp = (events) => ({
  listen() {
    events.push("listen");
    const server = new EventTarget();
    server.close = (callback) => {
      events.push("close-server");
      callback();
    };
    queueMicrotask(() => server.dispatchEvent(new Event("listening")));
    return server;
  },
});

test("loads dotenv configuration before the app reads CORS origins", async (t) => {
  const previousOrigins = process.env.ALLOWED_ORIGINS;
  const previousNodeEnv = process.env.NODE_ENV;
  const directory = await mkdtemp(join(tmpdir(), "careerminds-env-"));
  const envPath = join(directory, ".env");
  await writeFile(envPath, "ALLOWED_ORIGINS=http://configured.example\n");
  delete process.env.ALLOWED_ORIGINS;
  process.env.NODE_ENV = "production";

  t.after(async () => {
    if (previousOrigins === undefined) delete process.env.ALLOWED_ORIGINS;
    else process.env.ALLOWED_ORIGINS = previousOrigins;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    await rm(directory, { recursive: true, force: true });
  });

  const app = await loadApp({ path: envPath, override: true, quiet: true });
  const server = app.listen(0);
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api`, {
    method: "OPTIONS",
    headers: {
      Origin: "http://configured.example",
      "Access-Control-Request-Method": "GET",
    },
  });

  assert.equal(response.headers.get("access-control-allow-origin"), "http://configured.example");
});

test("waits for database initialization before listening and shuts down cleanly", async () => {
  const events = [];
  const processRef = new EventTarget();
  processRef.exitCode = 0;
  processRef.on = processRef.addEventListener.bind(processRef);
  processRef.off = processRef.removeEventListener.bind(processRef);

  const { shutdown } = await startServer({
    app: createServerApp(events),
    connectDB: async () => events.push("connect-db"),
    disconnectDB: async () => events.push("disconnect-db"),
    processRef,
  });

  assert.deepEqual(events, ["connect-db", "listen"]);
  await shutdown();
  assert.deepEqual(events, ["connect-db", "listen", "close-server", "disconnect-db"]);
});

test("does not listen when database initialization fails", async () => {
  const events = [];

  await assert.rejects(
    startServer({
      app: createServerApp(events),
      connectDB: async () => {
        throw new Error("database unavailable");
      },
      disconnectDB: async () => events.push("disconnect-db"),
    }),
    /database unavailable/
  );

  assert.deepEqual(events, []);
});
