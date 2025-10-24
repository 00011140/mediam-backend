// controllers/AuthController.ts
import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { PaymeMethod } from "../enum/transaction.js";
import TransactionService from "../services/payme_service.js";


const JWT_SECRET = process.env.JWT_SECRET || "changeme";

export class PaymeController {
    // Pay
    static async pay(req: Request, res: Response, next: NextFunction) {
        try {
            const { method, params, id } = req.body
            switch (method) {
                case PaymeMethod.CheckPerformTransaction: {
                    await TransactionService.checkPerformTransaction(params, id)
                    return res.json({ result: { allow: true } })
                }
                case PaymeMethod.CheckTransaction: {
                    const result = await TransactionService.checkTransaction(params, id)
                    return res.json({ result, id })
                }
                case PaymeMethod.CreateTransaction: {
                    const result = await TransactionService.createTransaction(params, id)
                    return res.json({ result, id })
                }
                case PaymeMethod.PerformTransaction: {
                    const result = await TransactionService.performTransaction(params, id)
                    return res.json({ result, id })
                }
                case PaymeMethod.CancelTransaction: {
                    const result = await TransactionService.cancelTransaction(params, id)
                    return res.json({ result, id })
                }
                case PaymeMethod.GetStatement: {
                    const result = await TransactionService.getStatement(params, id)
                    return res.json({ result: { transactions: result } })
                }
            }
        } catch (err) {
            next(err);
            console.error(err);
            res.status(500).json({ error: "Pay failed" });
        }
    }

    // Checkout
    static async checkout(req: Request, res: Response) {
        try {
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: "Pay failed" });
        }
    }

}
