import mongoose from "mongoose";
import { logError, logInfo } from "../utils/safeLogger.js";

const connectDB = async () => {
  const connection = await mongoose.connect(process.env.MONGO_URI);
  logInfo("database.connected", "database.connect");
  return connection;
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
  logInfo("database.disconnected", "database.disconnect");
};

export default connectDB;