// controllers/AuthController.ts
import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";

const JWT_SECRET = process.env.JWT_SECRET || "changeme";

export class AuthController {
    // Signup
    static async signup(req: Request, res: Response) {
        try {
            const { email, password } = req.body;

            const existing = await User.findOne({ email });
            if (existing) return res.status(400).json({ error: "Email already in use" });

            const user = new User({ email, password });
            await user.save();

            const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: "7d" });

            res.json({ success: true, token, user: { id: user._id, email: user.phoneNumber, role: user.role } });
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: "Signup failed" });
        }
    }

    // Login
    static async login(req: Request, res: Response) {
        try {
            const { phoneNumber, password } = req.body;

            const user = await User.findOne({ phoneNumber });
            if (!user) return res.status(400).json({ error: "Invalid credentials" });

            const isMatch = await user.comparePassword(password);
            if (!isMatch) return res.status(400).json({ error: "Invalid credentials" });

            const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: "7d" });

            res.json({ success: true, token, user });
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: "Login failed" });
        }
    }
}
