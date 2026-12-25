import dotenv from "dotenv";

export const loadApp = async (options) => {
  dotenv.config(options);
  const { default: app } = await import("../app.js");
  return app;
};
