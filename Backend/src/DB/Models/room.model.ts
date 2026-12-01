import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type RoomStatus = 'Available' | 'Occupied' | 'Maintenance';

export interface IRoom extends Document {
  roomId: string;
  roomNumber: string;
  roomType: string;
  roomCharges: number;
  monthlyRate: number;
  categoryId?: Types.ObjectId;
  status: RoomStatus;
  floor: number;
  currentGuestId?: Types.ObjectId | null;
  currentBookingId?: Types.ObjectId | null;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const roomSchema = new Schema<IRoom>(
  {
    roomId: {
      type: String,
      unique: true,
      trim: true,
    },
    roomNumber: {
      type: String,
      required: [true, 'Room number is required'],
      unique: true,
      trim: true,
    },
    roomType: {
      type: String,
      default: 'Standard',
      trim: true,
    },
    roomCharges: {
      type: Number,
      default: 0,
      min: [0, 'Room charges cannot be negative'],
    },
    monthlyRate: {
      type: Number,
      default: 0,
      min: [0, 'Monthly package rate cannot be negative'],
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'RoomCategory',
    },
    status: {
      type: String,
      enum: ['Available', 'Occupied', 'Maintenance'] as RoomStatus[],
      default: 'Available' as RoomStatus,
    },
    floor: {
      type: Number,
      default: 1,
    },
    currentGuestId: {
      type: Schema.Types.ObjectId,
      ref: 'Guest',
      default: null,
    },
    currentBookingId: {
      type: Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

roomSchema.pre('validate', async function (next) {
  try {
    if (!this.roomId && this.roomNumber) {
      this.roomId = `RM-${this.roomNumber.trim().toUpperCase()}`;
    }
    next();
  } catch (error) {
    next(error as Error);
  }
});

export const Room: Model<IRoom> = mongoose.model<IRoom>('Room', roomSchema);
