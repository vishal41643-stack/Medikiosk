import { Router } from "express";
import { createAuthController } from "../controllers/authController.js";
import { authRateLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { loginFormSchema } from "../validators/authValidator.js";

export function createAuthRouter({ prisma }) {
  const router = Router();
  const controller = createAuthController({ prisma });

  router.post(
    "/login",
    authRateLimiter,
    validateBody(loginFormSchema),
    controller.physicianLogin
  );

  router.post(
    "/admin/login",
    authRateLimiter,
    validateBody(loginFormSchema),
    controller.adminLogin
  );

  return router;
}
