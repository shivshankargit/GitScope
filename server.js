import express from "express";
import cors from "cors";
import pool from "./config/db.js";
import profileRoutes from "./routes/profileRoutes.js";

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/profiles", profileRoutes);

// Global Error Handler
app.use((err, req, res, _next) => {
  // Catch malformed JSON errors from express.json()
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Invalid JSON format in request body." });
  }

  console.error(" Unhandled Express Error:", err);
  res.status(500).json({ error: "An unexpected server error occurred." });
});

const PORT = process.env.PORT || 3000;
let server;

if (process.env.NODE_ENV !== "test") {
  server = app.listen(PORT, () => {
    console.log(`\n Server running on http://localhost:${PORT}`);
  });
}

// Graceful Shutdown
async function gracefulShutdown(signal) {
  console.log(`\n ${signal} received. Shutting down gracefully...`);
  if (server) {
    server.close(() => {
      console.log(" HTTP server closed.");
      pool.end().then(() => {
        console.log(" Database pool closed.");
        process.exit(0);
      });
    });
  } else {
    pool.end().then(() => process.exit(0));
  }
  // Force exit if shutdown takes longer than 10 seconds
  setTimeout(() => {
    console.error(" Forced shutdown after timeout.");
    process.exit(1);
  }, 10000);
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

process.on("uncaughtException", (err) => {
  console.error(" Uncaught Exception:", err);
  gracefulShutdown("uncaughtException");
});

process.on("unhandledRejection", (reason) => {
  console.error(" Unhandled Rejection:", reason);
  gracefulShutdown("unhandledRejection");
});

export { app, server };
