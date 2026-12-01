import { Types } from 'mongoose';
import { Booking, IBooking } from '../DB/Models/booking.model.js';
import { Invoice, IInvoice, PaymentMethod } from '../DB/Models/invoice.model.js';
import { Payment } from '../DB/Models/payment.model.js';
import { WaterBottleSupply } from '../DB/Models/waterBottle.model.js';

export interface StayBillingSummary {
  booking: IBooking;
  invoice: IInvoice;
  roomCharges: number;
  waterBottleCharges: number;
  totalAmount: number;
  paidAmount: number;
  outstandingBalance: number;
}

/**
 * Recalculates water bottle charges, total payable, total payments received,
 * and outstanding balance for a stay and syncs both Booking and Invoice.
 */
export const syncStayAndInvoiceBilling = async (
  bookingId: Types.ObjectId | string,
  options?: {
    roomCharges?: number;
    employeeId?: Types.ObjectId | string;
    defaultMethod?: PaymentMethod;
  }
): Promise<StayBillingSummary | null> => {
  const booking = await Booking.findById(bookingId);
  if (!booking) return null;

  if (options?.roomCharges !== undefined) {
    booking.roomCharges = Math.max(0, Number(options.roomCharges));
  }

  const waterAgg = await WaterBottleSupply.aggregate([
    { $match: { bookingId: booking._id } },
    { $group: { _id: null, total: { $sum: '$totalAmount' } } },
  ]);
  const waterBottleCharges = Number(waterAgg[0]?.total || 0);

  const paymentAgg = await Payment.aggregate([
    { $match: { bookingId: booking._id } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  const paidAmount = Number(paymentAgg[0]?.total || 0);

  const roomCharges = Number(booking.roomCharges || 0);
  const totalAmount = roomCharges + waterBottleCharges;
  const outstandingBalance = Math.max(0, totalAmount - paidAmount);

  booking.waterBottleCharges = waterBottleCharges;
  booking.totalPrice = totalAmount;

  if (booking.status !== 'Cancelled') {
    if (paidAmount <= 0) {
      booking.paymentStatus = 'Pending';
    } else if (paidAmount >= totalAmount) {
      booking.paymentStatus = 'Paid';
    } else {
      booking.paymentStatus = 'Partial';
    }
  }
  await booking.save();

  let invoice = await Invoice.findOne({ bookingId: booking._id });
  const latestPayment = await Payment.findOne({ bookingId: booking._id }).sort({ paymentDate: -1, createdAt: -1 });

  if (!invoice) {
    invoice = new Invoice({
      bookingId: booking._id,
      guestId: booking.guestId,
      roomId: booking.roomId,
      employeeId: options?.employeeId,
      roomCharges,
      waterBottleCharges,
      totalAmount,
      paidAmount,
      outstandingBalance,
      method: latestPayment?.method || options?.defaultMethod || 'Cash',
    });
  } else {
    invoice.guestId = booking.guestId;
    invoice.roomId = booking.roomId;
    invoice.roomCharges = roomCharges;
    invoice.waterBottleCharges = waterBottleCharges;
    invoice.totalAmount = totalAmount;
    invoice.paidAmount = paidAmount;
    invoice.outstandingBalance = outstandingBalance;
    if (latestPayment?.method) {
      invoice.method = latestPayment.method;
    }
    if (options?.employeeId && !invoice.employeeId) {
      invoice.employeeId = options.employeeId as Types.ObjectId;
    }
  }

  await invoice.save();

  return {
    booking,
    invoice,
    roomCharges,
    waterBottleCharges,
    totalAmount,
    paidAmount,
    outstandingBalance,
  };
};
