// routes/auth.ts
import express from "express";
import { AuthController } from "../controllers/auth_controller.js";


export default () => {
    const router = express.Router();

    router.post("/signup", AuthController.signup);
    router.post("/login", AuthController.login);

    return router;
};