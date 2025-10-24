import { Request, Response, NextFunction } from 'express';
import { TransactionError } from '../errors/transaction_error.js';
import { BaseError } from '../errors/base_error.js';

export function errorMiddleware(err: any, req: Request, res: Response, next: NextFunction): void {
    // Handle Payme transaction-specific errors
    if ((err as TransactionError).isTransactionError) {
        const transactionErr = err as TransactionError;
        res.json({
            error: {
                code: transactionErr.transactionErrorCode,
                message: transactionErr.transactionErrorMessage,
                data: transactionErr.transactionData,
            },
            id: transactionErr.transactionId,
        });
        return;
    }

    // Handle application-defined BaseError types
    if (err instanceof BaseError) {
        res.status(err.status).json({
            message: err.message,
            errors: err.errors,
        });
        return;
    }

    // Handle unexpected errors
    res.status(500).json({
        message: err?.message || 'Internal Server Error',
    });
}
