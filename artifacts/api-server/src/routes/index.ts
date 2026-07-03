import express, { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import poolsRouter from "./pools";
import drawsRouter from "./draws";
import subscriptionsRouter from "./subscriptions";
import adminRouter from "./admin";
import gamesRouter from "./games";
import engineRouter from "./engine";
import checkinRouter from "./checkin";
import mathRouter from "./math";
import wordleRouter from "./wordle";
import holRouter from "./hol";
import memoryRouter from "./memory";
import pushRouter from "./push";
import kycRouter from "./kyc";
import walletRouter from "./wallet";
import storageRouter from "./storage";
import notificationsRouter from "./notifications";
import marketingRouter from "./marketing";
import socialTasksRouter from "./social-tasks";
import contentRouter from "./content";
import webhooksRouter from "./webhooks";
import { banCheckMiddleware } from "../middlewares/banCheck";

const router: IRouter = Router();

// Webhooks need raw body for signature verification — mount before express.json()
router.use("/webhooks", express.raw({ type: "application/json", limit: "200kb" }), webhooksRouter);

router.use(express.json({ limit: "100kb" }));
router.use(express.urlencoded({ extended: true, limit: "100kb" }));

router.use(healthRouter);
router.use(banCheckMiddleware as express.RequestHandler);
router.use(adminRouter);
router.use(usersRouter);
router.use(poolsRouter);
router.use(drawsRouter);
router.use(subscriptionsRouter);
router.use(gamesRouter);
router.use(engineRouter);
router.use(checkinRouter);
router.use(mathRouter);
router.use(wordleRouter);
router.use(holRouter);
router.use(memoryRouter);
router.use(pushRouter);
router.use(kycRouter);
router.use(walletRouter);
router.use(storageRouter);
router.use(notificationsRouter);
router.use(marketingRouter);
router.use(socialTasksRouter);
router.use(contentRouter);

if (process.env["NODE_ENV"] !== "production") {
  const { default: testingRouter } = await import("./testing");
  router.use(testingRouter);
}

export default router;
