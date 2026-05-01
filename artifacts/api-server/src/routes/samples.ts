import { Router, type IRouter } from "express";
import { getSamples } from "../lib/samples";

const router: IRouter = Router();

router.get("/samples", async (req, res) => {
  try {
    const samples = await getSamples();
    res.json(samples);
  } catch (err) {
    req.log.error({ err }, "Failed to load samples");
    res.json([]);
  }
});

export default router;
