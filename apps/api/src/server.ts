import { app } from "./app";
import { env } from "./config/env";

const server = app.listen(env.PORT, () => {
  console.log(
    JSON.stringify({
      level: "info",
      message: `EnterpriseX Core API listening on port ${env.PORT}`,
      environment: env.NODE_ENV,
      llmProvider: env.LLM_PROVIDER,
    })
  );
});

function shutdown(signal: string) {
  console.log(
    JSON.stringify({
      level: "info",
      message: `Received ${signal}, shutting down gracefully...`,
    })
  );
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
