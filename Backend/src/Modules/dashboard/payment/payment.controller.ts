import { Request, Response } from 'express';
import { Payment } from '../../../DB/Models/payment.model.js';
import { Booking } from '../../../DB/Models/booking.model.js';
import { PaymentMethod } from '../../../DB/Models/invoice.model.js';
import { syncStayAndInvoiceBilling } from '../../../utils/billing.js';

const ALLOWED_METHODS: PaymentMethod[] = ['Cash', 'UPI', 'Bank Transfer'];

export const getAllPayments = async (req: Request, res: Response): Promise<void> => {
  try {
    const { bookingId, guestId, method } = req.query;
    const filter: Record<string, unknown> = {};
    if (bookingId) filter.bookingId = bookingId;
    if (guestId) filter.guestId = guestId;
    if (method && ALLOWED_METHODS.includes(method as PaymentMethod)) {
      filter.method = method;
    }

    const payments = await Payment.find(filter)
      .populate('guestId', 'guestId fullName phone')
      .populate('bookingId', 'bookingNumber status roomCharges waterBottleCharges totalPrice')
      .populate('roomId', 'roomId roomNumber roomType')
      .populate('recordedBy', 'fullName role')
      .sort({ paymentDate: -1, createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: payments.length,
      data: { payments },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const createPayment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { bookingId, amount, method, paymentDate, reference, remarks, isAdvance } = req.body;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      res.status(400).json({ success: false, message: 'Payment amount must be greater than 0' });
      return;
    }

    if (!ALLOWED_METHODS.includes(method)) {
      res.status(400).json({
        success: false,
        message: `Payment method must be one of: ${ALLOWED_METHODS.join(', ')}`,
      });
      return;
    }

    const stay = await Booking.findById(bookingId);
    if (!stay) {
      res.status(404).json({ success: false, message: 'Stay not found' });
      return;
    }

    if (stay.status === 'Cancelled') {
      res.status(400).json({ success: false, message: 'Cannot record payment for a cancelled stay' });
      return;
    }

    const recordedBy = res.locals.user?._id;
    const parsedDate = paymentDate ? new Date(paymentDate) : new Date();

    // Prevent accidental duplicate submission within 10 seconds with identical stay, amount, and method
    const tenSecondsAgo = new Date(Date.now() - 10 * 1000);
    const duplicate = await Payment.findOne({
      bookingId: stay._id,
      amount: numericAmount,
      method,
      createdAt: { $gte: tenSecondsAgo },
    });

    if (duplicate) {
      res.status(409).json({
        success: false,
        message: 'Duplicate payment submission detected. Please wait a moment before recording the same amount again.',
      });
      return;
    }

    const payment = await Payment.create({
      guestId: stay.guestId,
      bookingId: stay._id,
      roomId: stay.roomId,
      amount: numericAmount,
      method,
      paymentDate: parsedDate,
      reference: reference ? String(reference).trim() : '',
      remarks: remarks ? String(remarks).trim() : '',
      isAdvance: Boolean(isAdvance),
      recordedBy,
    });

    const billing = await syncStayAndInvoiceBilling(stay._id.toString(), {
      employeeId: recordedBy,
      defaultMethod: method,
    });

    const populated = await Payment.findById(payment._id)
      .populate('guestId', 'guestId fullName phone')
      .populate('bookingId', 'bookingNumber status totalPrice')
      .populate('roomId', 'roomId roomNumber roomType')
      .populate('recordedBy', 'fullName role');

    res.status(201).json({
      success: true,
      message: 'Payment recorded successfully',
      data: {
        payment: populated,
        billing,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const deletePayment = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      res.status(404).json({ success: false, message: 'Payment record not found' });
      return;
    }

    const bookingId = payment.bookingId.toString();
    await payment.deleteOne();
    await syncStayAndInvoiceBilling(bookingId);

    res.status(200).json({
      success: true,
      message: 'Payment record deleted and balance recalculated',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
