import { Router, type IRouter } from "express";
import healthRouter from "./health";
import booksRouter from "./books";
import configRouter from "./config";
import playerRouter from "./player";

const router: IRouter = Router();

router.use(healthRouter);
router.use(configRouter);
router.use(booksRouter);
router.use(playerRouter);

export default router;
