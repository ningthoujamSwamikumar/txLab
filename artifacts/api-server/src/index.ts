import app from "./app";
import { logger } from "./lib/logger";
import dotenv from "dotenv";
dotenv.config();

// PORT defaults to 8080 for local development.
// In Replit and production it is injected by the runner.
const port = Number(process.env["PORT"] ?? 8080);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${process.env["PORT"]}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});
