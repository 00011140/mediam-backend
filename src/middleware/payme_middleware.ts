import base64 from 'base-64';
import { Request, Response, NextFunction } from 'express';
import { TransactionError } from '../errors/transaction_error.js';
import { PaymeError } from '../enum/transaction.js';
// import { TransactionError } from '../errors/transaction _erro.js';
// import { PaymeError } from '../enum/transaction.enum';


export const paymeMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    try {
        const PAYME_MERCHANT_KEY = process.env.PAYME_MERCHANT_KEY ?? '';

        const { id } = req.body;
        const authHeader = req.headers.authorization;
        const token = authHeader?.split(' ')[1];

        console.log(`ID: ${id}`);
        console.log(`PAYME_MERCHANT_KEY: ${PAYME_MERCHANT_KEY}`);
        console.log(`authHeader: ${authHeader}`);
        console.log(`token: ${token}`);

        if (!token) {
            throw new TransactionError(PaymeError.InvalidAuthorization, id);
        }

        const decoded = base64.decode(token);

        console.log();

        if (!decoded.includes(PAYME_MERCHANT_KEY)) {
            throw new TransactionError(PaymeError.InvalidAuthorization, id);
        }

        next();
    } catch (err) {
        next(err);
    }
};
