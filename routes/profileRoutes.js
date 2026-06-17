import { Router } from "express";
import {
  analyzeProfile,
  getAllProfiles,
  getProfile,
  deleteProfile,
} from "../controllers/profileController.js";

const router = Router();

router.post("/analyze", analyzeProfile);
router.get("/", getAllProfiles);
router.get("/:username", getProfile);
router.delete("/:username", deleteProfile);

export default router;
