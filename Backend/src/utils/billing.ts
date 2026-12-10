import { Types } from 'mongoose';
import { Booking, IBooking } from '../DB/Models/booking.model.js';
import { Guest } from '../DB/Models/guest.model.js';
import { Invoice, IInvoice, PaymentMethod } from '../DB/Models/invoice.model.js';
import { Payment } from '../DB/Models/payment.model.js';
import { Room } from '../DB/Models/room.model.js';
import { WaterBottleSupply } from '../DB/Models/waterBottle.model.js';

export interface StayBillingSummary {
  booking: IBooking;
  invoice: IInvoice;
  roomCharges: number;
  waterBottleCharges: number;
  teaCharges: number;
  totalAmount: number;
  paidAmount: number;
  outstandingBalance: number;
}

/**
 * Recalculates water bottle charges, tea charges, total payable, total payments received,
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

  const [suppliesAgg, paymentAgg, existingInvoice, latestPayment, roomDoc, guestDoc] = await Promise.all([
    WaterBottleSupply.aggregate([
      { $match: { bookingId: booking._id } },
      { $group: { _id: { $ifNull: ['$serviceType', 'Water Bottle'] }, total: { $sum: '$totalAmount' } } },
    ]),
    Payment.aggregate([
      { $match: { bookingId: booking._id } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Invoice.findOne({ bookingId: booking._id }),
    Payment.findOne({ bookingId: booking._id }).sort({ paymentDate: -1, createdAt: -1 }).lean(),
    Room.findById(booking.roomId).select('roomNumber').lean(),
    Guest.findById(booking.guestId).select('fullName phone').lean(),
  ]);

  let waterBottleCharges = 0;
  let teaCharges = 0;
  for (const row of suppliesAgg) {
    if (row._id === 'Tea') teaCharges += Number(row.total || 0);
    else waterBottleCharges += Number(row.total || 0);
  }

  const paidAmount = Number(paymentAgg[0]?.total || 0);
  const roomCharges = Number(booking.roomCharges || 0);
  const totalAmount = roomCharges + waterBottleCharges + teaCharges;
  const outstandingBalance = Math.max(0, totalAmount - paidAmount);

  booking.waterBottleCharges = waterBottleCharges;
  booking.teaCharges = teaCharges;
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

  let invoice = existingInvoice;
  if (!invoice) {
    invoice = new Invoice({
      bookingId: booking._id,
      guestId: booking.guestId,
      roomId: booking.roomId,
      employeeId: options?.employeeId,
      roomCharges,
      waterBottleCharges,
      teaCharges,
      totalAmount,
      paidAmount,
      outstandingBalance,
      method: latestPayment?.method || options?.defaultMethod || 'Cash',
      stayNumberSnapshot: booking.bookingNumber || '',
      roomNumberSnapshot: roomDoc?.roomNumber || '',
      guestNameSnapshot: guestDoc?.fullName || '',
      guestPhoneSnapshot: guestDoc?.phone || '',
    });
  } else {
    invoice.guestId = booking.guestId;
    invoice.roomId = booking.roomId;
    invoice.roomCharges = roomCharges;
    invoice.waterBottleCharges = waterBottleCharges;
    invoice.teaCharges = teaCharges;
    invoice.totalAmount = totalAmount;
    invoice.paidAmount = paidAmount;
    invoice.outstandingBalance = outstandingBalance;
    if (booking.bookingNumber) invoice.stayNumberSnapshot = booking.bookingNumber;
    if (roomDoc?.roomNumber) invoice.roomNumberSnapshot = roomDoc.roomNumber;
    if (guestDoc?.fullName) invoice.guestNameSnapshot = guestDoc.fullName;
    if (guestDoc?.phone) invoice.guestPhoneSnapshot = guestDoc.phone;
    if (latestPayment?.method) {
      invoice.method = latestPayment.method;
    }
    if (options?.employeeId && !invoice.employeeId) {
      invoice.employeeId = options.employeeId as Types.ObjectId;
    }
  }

  await Promise.all([booking.save(), invoice.save()]);

  return {
    booking,
    invoice,
    roomCharges,
    waterBottleCharges,
    teaCharges,
    totalAmount,
    paidAmount,
    outstandingBalance,
  };
};
