import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type BookingStatus = 'Pending' | 'Confirmed' | 'CheckedIn' | 'CheckedOut' | 'Cancelled';
export type PaymentStatus = 'Pending' | 'Partial' | 'Paid' | 'Refunded';

export interface IBooking extends Document {
  bookingNumber?: string;
  guestId: Types.ObjectId;
  roomId: Types.ObjectId;
  checkInDate: Date;
  checkOutDate: Date;
  actualCheckOutDate?: Date;
  status: BookingStatus;
  stayPackage: 'Daily' | 'Monthly';
  stayDuration: number;
  completedDays: number;
  unitRate: number;
  roomCharges: number;
  waterBottleCharges: number;
  teaCharges: number;
  totalPrice: number;
  numberOfGuests: number;
  paymentStatus: PaymentStatus;
  specialRequests: string;
  checkedInBy?: Types.ObjectId;
  checkedOutBy?: Types.ObjectId;
  cancelledAt?: Date;
  cancelReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BOOKING_NUMBER_MIN = 1000;
const BOOKING_NUMBER_MAX = 9999;
const BOOKING_NUMBER_ATTEMPTS = 80;

const createRandomBookingNumber = (): string => {
  return String(Math.floor(BOOKING_NUMBER_MIN + Math.random() * (BOOKING_NUMBER_MAX - BOOKING_NUMBER_MIN + 1)));
};

const generateUniqueBookingNumberForModel = async (
  model: Model<IBooking>,
  excludeId?: Types.ObjectId | string
): Promise<string> => {
  for (let attempt = 0; attempt < BOOKING_NUMBER_ATTEMPTS; attempt += 1) {
    const candidate = createRandomBookingNumber();
    const query: Record<string, unknown> = { bookingNumber: candidate };

    if (excludeId) {
      query._id = { $ne: excludeId };
    }

    const exists = await model.exists(query as any);
    if (!exists) return candidate;
  }

  throw new Error('Could not generate a unique 4-digit stay ID. Please try again.');
};

const bookingSchema = new Schema<IBooking>(
  {
    bookingNumber: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
      match: [/^\d{4}$/, 'Stay ID must be exactly 4 digits'],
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
    checkInDate: {
      type: Date,
      required: [true, 'Check-in date and time is required'],
    },
    checkOutDate: {
      type: Date,
      required: [true, 'Expected check-out date and time is required'],
    },
    actualCheckOutDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'CheckedIn', 'CheckedOut', 'Cancelled'] as BookingStatus[],
      default: 'CheckedIn' as BookingStatus,
    },
    stayPackage: {
      type: String,
      enum: ['Daily', 'Monthly'],
      default: 'Daily',
    },
    stayDuration: {
      type: Number,
      default: 1,
      min: 1,
    },
    completedDays: {
      type: Number,
      default: 0,
      min: 0,
    },
    unitRate: {
      type: Number,
      default: 0,
      min: 0,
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
    totalPrice: {
      type: Number,
      required: [true, 'Total price is required'],
      min: 0,
    },
    numberOfGuests: {
      type: Number,
      default: 1,
      min: 1,
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Partial', 'Paid', 'Refunded'] as PaymentStatus[],
      default: 'Pending' as PaymentStatus,
    },
    specialRequests: {
      type: String,
      default: '',
    },
    checkedInBy: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
    checkedOutBy: {
      type: Schema.Types.ObjectId,
      ref: 'Employee',
    },
    cancelledAt: {
      type: Date,
    },
    cancelReason: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

bookingSchema.pre('validate', async function (next) {
  try {
    if (!this.bookingNumber) {
      const BookingModel = this.constructor as Model<IBooking>;
      this.bookingNumber = await generateUniqueBookingNumberForModel(BookingModel, this._id as Types.ObjectId);
    }

    if ((this.roomCharges === undefined || this.roomCharges === 0) && this.totalPrice > 0) {
      this.roomCharges = Math.max(0, this.totalPrice - (this.waterBottleCharges || 0) - (this.teaCharges || 0));
    }

    next();
  } catch (error) {
    next(error as Error);
  }
});

bookingSchema.index({ status: 1, checkInDate: -1 });
bookingSchema.index({ roomId: 1, status: 1 });
bookingSchema.index({ guestId: 1, checkInDate: -1 });

export const Booking: Model<IBooking> = mongoose.model<IBooking>('Booking', bookingSchema);

export const generateUniqueBookingNumber = async (excludeId?: Types.ObjectId | string): Promise<string> => {
  return generateUniqueBookingNumberForModel(Booking, excludeId);
};

export const ensureBookingNumber = async (booking: IBooking | null): Promise<IBooking | null> => {
  if (!booking || booking.bookingNumber) return booking;

  booking.bookingNumber = await generateUniqueBookingNumber(booking._id as Types.ObjectId);
  await booking.save();

  return booking;
};

export const backfillMissingBookingNumbers = async (): Promise<void> => {
  const bookings = await Booking.find({ $or: [{ bookingNumber: { $exists: false } }, { bookingNumber: '' }, { bookingNumber: null }] });

  for (const booking of bookings) {
    await ensureBookingNumber(booking);
  }
};
