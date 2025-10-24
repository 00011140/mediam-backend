import mongoose from 'mongoose';
import { PaymeError, PaymeData, TransactionState } from '../enum/transaction.js';
import { User, IUser } from '../models/User.js';
import Video from '../models/Video.js';
import Transaction, { ITransaction } from '../models/Transaction.js';
import { TransactionError } from '../errors/transaction_error.js';

interface Account {
    user_id: string;
    product_id: string;
}

interface TransactionParams {
    id: string;
    time?: number;
    amount: number;
    account: Account;
    reason?: number;
    from?: number;
    to?: number;
}

class TransactionService {
    async checkPerformTransaction(params: TransactionParams, id: string): Promise<void> {
        const { account } = params;
        let { amount } = params;


        if (!mongoose.Types.ObjectId.isValid(account.user_id)) {
            throw new TransactionError(PaymeError.UserNotFound, id, PaymeData.UserId);
        }
        if (!mongoose.Types.ObjectId.isValid(account.product_id)) {
            throw new TransactionError(PaymeError.ProductNotFound, id, PaymeData.ProductId);
        }

        amount = Math.floor(amount / 100);

        const user = await User.findById(account.user_id).exec();
        if (!user) throw new TransactionError(PaymeError.UserNotFound, id, PaymeData.UserId);

        const product = await Video.findById(account.product_id).exec();
        if (!product) throw new TransactionError(PaymeError.ProductNotFound, id, PaymeData.ProductId);

        if (amount !== product.price) {
            throw new TransactionError(PaymeError.InvalidAmount, id);
        }


    }

    async checkTransaction(params: TransactionParams, id: string) {
        const transaction = await Transaction.findOne({ id: params.id }).exec();
        if (!transaction) throw new TransactionError(PaymeError.TransactionNotFound, id);


        return {
            create_time: transaction.create_time,
            perform_time: transaction.perform_time,
            cancel_time: transaction.cancel_time,
            transaction: transaction.id,
            state: transaction.state,
            reason: transaction.reason,
        };


    }

    async createTransaction(params: TransactionParams, id: string) {
        const { account, time } = params;
        let { amount } = params;
        amount = Math.floor(amount / 100);


        await this.checkPerformTransaction(params, id);

        let transaction = await Transaction.findOne({ id: params.id }).exec();
        if (transaction) {
            if (transaction.state !== TransactionState.Pending) {
                throw new TransactionError(PaymeError.CantDoOperation, id);
            }

            const currentTime = Date.now();
            const isValidTime = (currentTime - transaction.create_time) / 60000 < 12;
            if (!isValidTime) {
                await Transaction.findOneAndUpdate(
                    { id: params.id },
                    { state: TransactionState.PendingCanceled, reason: 4 }
                ).exec();

                throw new TransactionError(PaymeError.CantDoOperation, id);
            }

            return {
                create_time: transaction.create_time,
                transaction: transaction.id,
                state: TransactionState.Pending,
            };
        }

        transaction = await Transaction
            .findOne({ user: account.user_id, product: account.product_id, provider: 'payme' })
            .exec();

        if (transaction) {
            if (transaction.state === TransactionState.Paid)
                throw new TransactionError(PaymeError.AlreadyDone, id);
            if (transaction.state === TransactionState.Pending)
                throw new TransactionError(PaymeError.Pending, id);
        }

        const newTransaction = await Transaction.create({
            id: params.id,
            state: TransactionState.Pending,
            amount,
            user: account.user_id,
            product: account.product_id,
            create_time: time,
            provider: 'payme',
        });

        return {
            transaction: newTransaction.id,
            state: TransactionState.Pending,
            create_time: newTransaction.create_time,
        };


    }

    async performTransaction(params: TransactionParams, id: string) {
        const currentTime = Date.now();
        const transaction = await Transaction.findOne({ id: params.id }).exec();


        if (!transaction) throw new TransactionError(PaymeError.TransactionNotFound, id);

        if (transaction.state !== TransactionState.Pending) {
            if (transaction.state !== TransactionState.Paid) {
                throw new TransactionError(PaymeError.CantDoOperation, id);
            }
            return {
                perform_time: transaction.perform_time,
                transaction: transaction.id,
                state: TransactionState.Paid,
            };
        }

        const isValidTime = (currentTime - transaction.create_time) / 60000 < 12;
        if (!isValidTime) {
            await Transaction.findOneAndUpdate(
                { id: params.id },
                { state: TransactionState.PendingCanceled, reason: 4, cancel_time: currentTime }
            ).exec();
            throw new TransactionError(PaymeError.CantDoOperation, id);
        }

        await Transaction.findOneAndUpdate(
            { id: params.id },
            { state: TransactionState.Paid, perform_time: currentTime }
        ).exec();

        return {
            perform_time: currentTime,
            transaction: transaction.id,
            state: TransactionState.Paid,
        };


    }

    async cancelTransaction(params: TransactionParams, id: string) {
        const transaction = await Transaction.findOne({ id: params.id }).exec();
        if (!transaction) throw new TransactionError(PaymeError.TransactionNotFound, id);


        const currentTime = Date.now();

        if (transaction.state > 0) {
            await Transaction.findOneAndUpdate(
                { id: params.id },
                {
                    state: -Math.abs(transaction.state),
                    reason: params.reason,
                    cancel_time: currentTime,
                }
            ).exec();
        }

        return {
            cancel_time: transaction.cancel_time || currentTime,
            transaction: transaction.id,
            state: -Math.abs(transaction.state),
        };


    }

    async getStatement(params: TransactionParams, id: string) {
        const { from = 0, to = Date.now() } = params;
        const transactions = await Transaction
            .find({ create_time: { $gte: from, $lte: to }, provider: 'payme' })
            .exec();


        return transactions.map(t => ({
            id: t.id,
            time: t.create_time,
            amount: t.amount,
            account: {
                user_id: t.user,
                product_id: t.product,
            },
            create_time: t.create_time,
            perform_time: t.perform_time,
            cancel_time: t.cancel_time,
            transaction: t.id,
            state: t.state,
            reason: t.reason,
        }));


    }
}

export default new TransactionService();
