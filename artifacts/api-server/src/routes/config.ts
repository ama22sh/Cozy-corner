import { Router, type IRouter } from "express";

const router: IRouter = Router();

/**
 * GET /api/config — read by the game at start-up.
 *  - minClientVersion: older apps are asked to update (set MIN_CLIENT_VERSION).
 *  - latestClientVersion: newer app available, update is optional.
 *  - maintenance: set MAINTENANCE_MESSAGE to pause online features with a message.
 *  - serverTime: the server's clock (ms), so daily rewards need not trust the phone's clock.
 * Values come from environment variables, so they change without a new release.
 */
router.get("/config", (_req, res) => {
  const message = process.env.MAINTENANCE_MESSAGE?.trim();
  res.set("Cache-Control", "no-store").json({
    minClientVersion: process.env.MIN_CLIENT_VERSION ?? "0.0.0",
    latestClientVersion: process.env.LATEST_CLIENT_VERSION ?? null,
    maintenance: message ? { active: true, message } : { active: false, message: null },
    serverTime: Date.now(),
  });
});

export default router;
