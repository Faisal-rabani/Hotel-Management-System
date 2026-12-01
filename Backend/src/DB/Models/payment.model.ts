import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import { PaymentMethod } from './invoice.model.js';

export interface IPayment extends Document {
  paymentId: string;
  guestId: Types.ObjectId;
  bookingId: Types.ObjectId;
  roomId: Types.ObjectId;
  amount: number;
  method: PaymentMethod;
  paymentDate: Date;
  reference: string;
  remarks: string;
  isAdvance: boolean;
  recordedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    paymentId: {
      type: String,
      unique: true,
      trim: true,
    },
    guestId: {
      type: Schema.Types.ObjectId,
      ref: 'Guest',
      required: [true, 'Guest ID is required'],
    },
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Stay ID is required'],
    },
    roomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
      required: [true, 'Room ID is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount received is required'],
      min: [0.01, 'Payment amount must be greater than 0'],
    },
    method: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank Transfer'] as PaymentMethod[],
      required: [true, 'Payment method is required'],
    },
    paymentDate: {
      type: Date,
      default: Date.now,
    },
    reference: {
      type: String,
      default: '',
      trim: true,
    },
    remarks: {
      type: String,
      default: '',
      trim: true,
    },
    isAdvance: {
      type: Boolean,
      default: false,
    },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
  },
  {
    timestamps: true,
  }
);

paymentSchema.pre('validate', function (next) {
  if (!this.paymentId) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    this.paymentId = `PAY-${rand}`;
  }
  next();
});

export const Payment: Model<IPayment> = mongoose.model<IPayment>('Payment', paymentSchema);
