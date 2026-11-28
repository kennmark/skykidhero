import { Router } from "express";

import {
  getPublishedSeasonsController,
  getPublishedSeasonBySlugController,
  getPublishedSeasonByNumberController,
} from "./season.controller.js";

import {
  seasonSlugParamSchema,
  seasonNumberParamSchema,
} from "./season.validation.js";

import { validate } from "../../middleware/validate.middleware.js";

const router = Router();

router.get(
  "/",
  getPublishedSeasonsController,
);

// Preferred public route used by the Step 10 frontend.
router.get(
  "/by-number/:number",
  validate(seasonNumberParamSchema, "params"),
  getPublishedSeasonByNumberController,
);

// Keep the existing route for backward compatibility.
router.get(
  "/number/:number",
  validate(seasonNumberParamSchema, "params"),
  getPublishedSeasonByNumberController,
);

router.get(
  "/:slug",
  validate(seasonSlugParamSchema, "params"),
  getPublishedSeasonBySlugController,
);

export default router;
