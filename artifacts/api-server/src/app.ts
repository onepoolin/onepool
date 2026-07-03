import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { clerkMiddleware } from "@clerk/express";
import router from "./routes";
import { logger } from "./lib/logger";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
} from "./middlewares/clerkProxyMiddleware";
import { WebhookHandlers } from "./webhookHandlers";
import { globalLimiter } from "./middlewares/rateLimiter";

const app: Express = express();

// Trust the Replit proxy so req.ip reflects real client IPs
app.set("trust proxy", 1);

const isDev = process.env["NODE_ENV"] !== "production";

function buildAllowedOrigins(): string[] {
  const origins: string[] = [];
  if (process.env["REPLIT_DOMAINS"]) {
    for (const d of process.env["REPLIT_DOMAINS"].split(",")) {
      const domain = d.trim();
      if (domain) origins.push(`https://${domain}`);
    }
  }
  if (isDev) {
    origins.push("http://localhost:3000");
    origins.push("http://localhost:5173");
    origins.push("http://localhost:8080");
  }
  return origins;
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "https://sdk.cashfree.com",
          "https://*.clerk.accounts.dev",
          "https://*.clerk.com",
        ],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: [
          "'self'",
          "https://*.clerk.accounts.dev",
          "https://*.clerk.com",
          "https://api.cashfree.com",
          "https://payments.cashfree.com",
          "https://pg.cashfree.com",
        ],
        frameSrc: [
          "'self'",
          "https://payments.cashfree.com",
          "https://sandbox.cashfree.com",
          "https://payments-test.cashfree.com",
          "https://pg.cashfree.com",
        ],
        objectSrc: ["'none'"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
    },
    frameguard: { action: "deny" },
  }),
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const allowed = buildAllowedOrigins();
      if (allowed.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  }),
);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        const rawUrl: string = req.url ?? "";
        const path = rawUrl.split("?")[0].replace(/\/\d+/g, "/:id");
        return {
          id: req.id,
          method: req.method,
          url: path,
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

app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
app.use(cookieParser());
app.use(clerkMiddleware());
app.use(globalLimiter);

app.use("/api", router);

app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
  logger.error({ err, path: req.path, method: req.method }, "Unhandled error");
  if (res.headersSent) return;
  res.status(500).json({ error: "Internal server error" });
});

export default app;
