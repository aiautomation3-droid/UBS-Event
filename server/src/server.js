import mongoose from "mongoose";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { env } from "./config/env.js";

let httpServer = null;

async function startServer() {
  await connectDB();

  httpServer = app.listen(env.port, () => {
    console.log(`Server listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  httpServer.on("error", async (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(
        `Port ${env.port} is already in use. Stop the existing server process (or check running node processes) before starting a new one.`
      );
    } else {
      console.error("HTTP server error:", error);
    }
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down gracefully...`);
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await mongoose.disconnect().catch(() => {});
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer().catch(async (error) => {
  console.error("Failed to start server:", error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
