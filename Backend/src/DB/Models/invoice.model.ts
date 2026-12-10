import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type InvoiceStatus = 'Pending' | 'Partial' | 'Paid' | 'Cancelled';
export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer';

export interface IInvoice extends Document {
  invoiceNumber: string;
  bookingId: Types.ObjectId;
  guestId?: Types.ObjectId;
  roomId?: Types.ObjectId;
  employeeId?: Types.ObjectId;
  roomCharges: number;
  waterBottleCharges: number;
  teaCharges: number;
  totalAmount: number;
  paidAmount: number;
  outstandingBalance: number;
  status: InvoiceStatus;
  method: PaymentMethod;
  issuedAt: Date;
  stayNumberSnapshot?: string;
  roomNumberSnapshot?: string;
  guestNameSnapshot?: string;
  guestPhoneSnapshot?: string;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: {
      type: String,
      unique: true,
      trim: true,
    },
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Stay ID is required'],
      unique: true,
    },
    guestId: {
      type: Schema.Types.ObjectId,
      ref: 'Guest',
    },
    roomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
    },
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
    roomCharges: {
      type: Number,
      default: 0,
      min: 0,
    },
    waterBottleCharges: {
      type: Number,
      default: 0,
      min: 0,
    },
    teaCharges: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: [true, 'Total amount is required'],
      min: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    outstandingBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['Pending', 'Partial', 'Paid', 'Cancelled'] as InvoiceStatus[],
      default: 'Pending' as InvoiceStatus,
    },
    method: {
      type: String,
      enum: ['Cash', 'UPI', 'Bank Transfer'] as PaymentMethod[],
      default: 'Cash' as PaymentMethod,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    stayNumberSnapshot: {
      type: String,
      default: '',
    },
    roomNumberSnapshot: {
      type: String,
      default: '',
    },
    guestNameSnapshot: {
      type: String,
      default: '',
    },
    guestPhoneSnapshot: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

invoiceSchema.pre('validate', async function (next) {
  try {
    if (!this.invoiceNumber) {
      const rand = Math.floor(10000 + Math.random() * 90000);
      this.invoiceNumber = `INV-${rand}`;
    }
    this.outstandingBalance = Math.max(0, (this.totalAmount || 0) - (this.paidAmount || 0));
    if (this.status !== 'Cancelled') {
      if (this.paidAmount <= 0) {
        this.status = 'Pending';
      } else if (this.paidAmount >= this.totalAmount) {
        this.status = 'Paid';
      } else {
        this.status = 'Partial';
      }
    }
    next();
  } catch (error) {
    next(error as Error);
  }
});

export const Invoice: Model<IInvoice> = mongoose.model<IInvoice>('Invoice', invoiceSchema);
