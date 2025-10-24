// routes/auth.ts
import express from "express";
import { AuthController } from "../controllers/auth_controller.js";
import { authMiddleware } from "../middleware/auth.js";
import { PaymeController } from "../controllers/payme_controller.js";
import { paymeMiddleware } from "../middleware/payme_middleware.js";


export default () => {
    const router = express.Router();

    router.post("/pay", paymeMiddleware, PaymeController.pay);
    router.post("/checkout", authMiddleware, PaymeController.checkout);

    return router;
};