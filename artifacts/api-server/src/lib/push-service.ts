/**
 * Push notification service using web-push (VAPID).
 *
 * VAPID keys are loaded from env vars VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY.
 * On first run (dev), keys are generated and saved to .vapid-keys.json so they
 * survive server restarts. In production, always set the env vars.
 */

import webpush from "web-push";
import fs from "fs";
import path from "path";
import { logger } from "./logger";

const VAPID_FILE = path.join(process.cwd(), ".vapid-keys.json");

function loadOrGenerateVapidKeys(): { publicKey: string; privateKey: string } {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  }
  try {
    const raw = fs.readFileSync(VAPID_FILE, "utf8");
    return JSON.parse(raw) as { publicKey: string; privateKey: string };
  } catch {
    const keys = webpush.generateVAPIDKeys();
    try { fs.writeFileSync(VAPID_FILE, JSON.stringify(keys, null, 2)); } catch { /* ignore */ }
    logger.info({ publicKey: keys.publicKey }, "push: generated new VAPID keys — set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in env for production");
    return keys;
  }
}

const vapidKeys = loadOrGenerateVapidKeys();

webpush.setVapidDetails("mailto:support@onepool.in", vapidKeys.publicKey, vapidKeys.privateKey);

export const vapidPublicKey = vapidKeys.publicKey;

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  icon?: string;
}

export async function sendPushNotification(
  subscription: { endpoint: string; p256dh: string; authKey: string },
  payload: PushPayload
): Promise<void> {
  await webpush.sendNotification(
    {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.authKey },
    },
    JSON.stringify(payload)
  );
}
