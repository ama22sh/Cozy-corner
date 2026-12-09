import express, { type Express, type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();
const isProduction = process.env.NODE_ENV === "production";

// Behind Cloudflare and Railway the client's real IP is in X-Forwarded-For.
// TRUST_PROXY = how many proxies sit in front (rate limits use the IP).
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? (isProduction ? 1 : 0)));
app.disable("x-powered-by");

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
// Security headers. The API serves JSON and images only, so the defaults fit;
// cross-origin images are allowed so the game can show book covers.
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
// Logins travel in the Authorization header, never cookies, so any origin may
// call the API (the Android app's pages have no origin at all).
app.use(cors({ credentials: false }));

/** Every route: a generous ceiling per IP address that only floods reach. */
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests. Please slow down and try again shortly." },
  }),
);

// Small bodies everywhere; PUT /api/save reads its own larger body after the sign-in check.
const smallJson = express.json({ limit: "16kb" });
app.use((req, res, next) => (req.method === "PUT" && req.path === "/api/save" ? next() : smallJson(req, res, next)));

app.use("/api", router);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found." });
});

// Errors: logged in full, answered without internals.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const status = (err as { status?: number })?.status;
  if (status && status >= 400 && status < 500) {
    // e.g. malformed JSON (400) or a body over the limit (413)
    res.status(status).json({ error: status === 413 ? "The request is too large." : "The request is not valid." });
    return;
  }
  req.log.error({ err }, "unhandled error");
  res.status(500).json({ error: "Something went wrong on our side. Please try again." });
});

export default app;
