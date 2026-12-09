import { Router, type IRouter } from "express";
import healthRouter from "./health";
import booksRouter from "./books";
import configRouter from "./config";
import playerRouter from "./player";
import accountRouter from "./account";

const router: IRouter = Router();

router.use(healthRouter);
router.use(configRouter);
router.use(booksRouter);
router.use(playerRouter);
router.use(accountRouter);

export default router;
