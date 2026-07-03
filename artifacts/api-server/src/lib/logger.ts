import pino from "pino";
import { pushError } from "./error-buffer";

const isProduction = process.env.NODE_ENV === "production";

const pinoLogger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: [
    "req.headers.authorization",
    "req.headers.cookie",
    "res.headers['set-cookie']",
  ],
  ...(isProduction
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: { colorize: true },
        },
      }),
});

const originalError = pinoLogger.error.bind(pinoLogger);

(pinoLogger as any).error = function (obj: unknown, msg?: string, ...args: unknown[]) {
  try {
    const errObj = typeof obj === "object" && obj !== null ? (obj as Record<string, unknown>) : {};
    const errInfo = errObj.err as { message?: string; stack?: string; name?: string } | undefined;
    pushError({
      timestamp: new Date().toISOString(),
      message: typeof obj === "string" ? obj : (msg ?? errObj.msg as string ?? "Error"),
      err: errInfo
        ? { message: errInfo.message ?? "Unknown", stack: errInfo.stack, type: errInfo.name }
        : undefined,
      context: typeof obj === "object" && obj !== null
        ? Object.fromEntries(Object.entries(errObj).filter(([k]) => k !== "err"))
        : undefined,
    });
  } catch {
    // never throw from logger
  }
  return originalError(obj as any, msg as any, ...args);
};

export const logger = pinoLogger;
