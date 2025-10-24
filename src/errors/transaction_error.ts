import { BaseError } from './base_error.js';

interface TransactionErrorMessage {
    uz: string;
    ru: string;
    en: string;
}

interface TransactionErrorInfo {
    name: string;
    code: number;
    message: TransactionErrorMessage | string;
}

export class TransactionError extends BaseError {
    transactionErrorCode: number;
    transactionErrorMessage: TransactionErrorMessage | string;
    transactionData: any;
    transactionId: string | number;
    isTransactionError: boolean;

    constructor(transactionError: TransactionErrorInfo, id: string | number, data?: any) {
        super(400, transactionError.name);

        this.transactionErrorCode = transactionError.code;
        this.transactionErrorMessage = transactionError.message;
        this.transactionData = data;
        this.transactionId = id;
        this.isTransactionError = true;

        Object.setPrototypeOf(this, TransactionError.prototype);
    }
}
