import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export type VipLevel = 'Bronze' | 'Silver' | 'Gold' | 'Platinum';

export interface IGuest extends Document {
  guestId: string;
  fullName: string;
  email?: string;
  phone: string;
  address: string;
  numberOfGuests: number;
  assignedRoomId?: Types.ObjectId | null;
  assignedRoomNumber?: string;
  stayPackage: 'Daily' | 'Monthly';
  stayDuration: number;
  remarks: string;
  nationalId?: string;
  vipLevel: VipLevel;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const generateGuestId = (): string => {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `GST-${rand}`;
};

const guestSchema = new Schema<IGuest>(
  {
    guestId: {
      type: String,
      unique: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      sparse: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
    numberOfGuests: {
      type: Number,
      default: 1,
      min: [1, 'Number of guests must be at least 1'],
    },
    assignedRoomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
      default: null,
    },
    assignedRoomNumber: {
      type: String,
      default: '',
      trim: true,
    },
    stayPackage: {
      type: String,
      enum: ['Daily', 'Monthly'],
      default: 'Daily',
    },
    stayDuration: {
      type: Number,
      default: 1,
      min: [1, 'Duration must be at least 1'],
    },
    remarks: {
      type: String,
      default: '',
      trim: true,
    },
    nationalId: {
      type: String,
      default: '',
      trim: true,
    },
    vipLevel: {
      type: String,
      enum: ['Bronze', 'Silver', 'Gold', 'Platinum'] as VipLevel[],
      default: 'Bronze' as VipLevel,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

guestSchema.pre('validate', async function (next) {
  try {
    if (!this.guestId) {
      const GuestModel = this.constructor as Model<IGuest>;
      for (let i = 0; i < 30; i += 1) {
        const candidate = generateGuestId();
        const exists = await GuestModel.exists({ guestId: candidate });
        if (!exists) {
          this.guestId = candidate;
          break;
        }
      }
      if (!this.guestId) {
        this.guestId = `GST-${Date.now().toString().slice(-6)}`;
      }
    }
    next();
  } catch (error) {
    next(error as Error);
  }
});

export const Guest: Model<IGuest> = mongoose.model<IGuest>('Guest', guestSchema);
