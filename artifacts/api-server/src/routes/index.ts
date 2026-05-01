import { Router, type IRouter } from "express";
import healthRouter from "./health";
import samplesRouter from "./samples";
import statsRouter from "./stats";
import incidentsRouter from "./incidents";
import replaysRouter from "./replays";

const router: IRouter = Router();

router.use(healthRouter);
router.use(samplesRouter);
router.use(statsRouter);
router.use(incidentsRouter);
router.use(replaysRouter);

export default router;
