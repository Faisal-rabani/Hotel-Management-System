import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export interface IWaterBottleSupply extends Document {
  supplyId: string;
  bookingId: Types.ObjectId;
  guestId: Types.ObjectId;
  roomId: Types.ObjectId;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  suppliedAt: Date;
  remarks: string;
  recordedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const waterBottleSchema = new Schema<IWaterBottleSupply>(
  {
    supplyId: {
      type: String,
      unique: true,
      trim: true,
    },
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Active stay ID is required'],
    },
    guestId: {
      type: Schema.Types.ObjectId,
      ref: 'Guest',
      required: [true, 'Guest ID is required'],
    },
    roomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
      required: [true, 'Room ID is required'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
    },
    unitPrice: {
      type: Number,
      required: [true, 'Unit price is required'],
      min: [0, 'Unit price cannot be negative'],
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    suppliedAt: {
      type: Date,
      default: Date.now,
    },
    remarks: {
      type: String,
      default: '',
      trim: true,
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

waterBottleSchema.pre('validate', function (next) {
  if (!this.supplyId) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    this.supplyId = `WB-${rand}`;
  }
  this.totalAmount = Number(this.quantity || 0) * Number(this.unitPrice || 0);
  next();
});

export const WaterBottleSupply: Model<IWaterBottleSupply> = mongoose.model<IWaterBottleSupply>(
  'WaterBottleSupply',
  waterBottleSchema
);
