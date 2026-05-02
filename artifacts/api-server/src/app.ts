import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

// CORS_ORIGIN restricts which frontend origins may call this API.
// Accepts a single URL, a comma-separated list of URLs, or "*" (default).
//
// Same-origin deployments (Replit, Nginx proxy, etc.) do not need this
// set because the browser never sends a cross-origin request in the
// first place.  Only set it when the frontend is served from a different
// origin than the API — e.g. CORS_ORIGIN=https://app.txlab.example.com
const rawCorsOrigin = process.env.CORS_ORIGIN;
const corsOptions: cors.CorsOptions = rawCorsOrigin
  ? {
    origin: rawCorsOrigin.includes(",")
      ? rawCorsOrigin.split(",").map((s) => s.trim())
      : rawCorsOrigin,
    credentials: true,
  }
  : { origin: "*" };

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

export default app;
