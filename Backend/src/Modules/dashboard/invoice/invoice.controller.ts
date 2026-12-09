import { Request, Response } from 'express';
import { Invoice } from '../../../DB/Models/invoice.model.js';
import { Payment } from '../../../DB/Models/payment.model.js';
import { WaterBottleSupply } from '../../../DB/Models/waterBottle.model.js';
import { syncStayAndInvoiceBilling } from '../../../utils/billing.js';

export const getAllInvoices = async (req: Request, res: Response): Promise<void> => {
  try {
    const invoices = await Invoice.find()
      .populate({
        path: 'bookingId',
        populate: [
          { path: 'guestId', select: 'guestId fullName phone address' },
          { path: 'roomId', select: 'roomId roomNumber roomType' },
        ],
      })
      .populate('guestId', 'guestId fullName phone address')
      .populate('roomId', 'roomId roomNumber roomType')
      .populate('employeeId', 'fullName role')
      .sort({ issuedAt: -1, createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: invoices.length,
      data: { invoices },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getInvoiceById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate({
        path: 'bookingId',
        populate: [
          { path: 'guestId', select: 'guestId fullName phone address numberOfGuests' },
          { path: 'roomId', select: 'roomId roomNumber roomType roomCharges' },
        ],
      })
      .populate('guestId', 'guestId fullName phone address')
      .populate('roomId', 'roomId roomNumber roomType')
      .populate('employeeId', 'fullName role');

    if (!invoice) {
      res.status(404).json({ success: false, message: 'Invoice not found' });
      return;
    }

    const bookingId = (invoice.bookingId as any)?._id || invoice.bookingId;
    const [payments, waterSupplies] = await Promise.all([
      Payment.find({ bookingId }).populate('recordedBy', 'fullName role').sort({ paymentDate: 1 }),
      WaterBottleSupply.find({ bookingId }).populate('recordedBy', 'fullName role').sort({ suppliedAt: 1 }),
    ]);

    res.status(200).json({
      success: true,
      data: { invoice, payments, waterSupplies },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getInvoiceByBookingId = async (req: Request<{ bookingId: string }>, res: Response): Promise<void> => {
  try {
    const summary = await syncStayAndInvoiceBilling(req.params.bookingId);
    if (!summary) {
      res.status(404).json({ success: false, message: 'Stay not found' });
      return;
    }

    const invoice = await Invoice.findById(summary.invoice._id)
      .populate('bookingId')
      .populate('guestId', 'guestId fullName phone address')
      .populate('roomId', 'roomId roomNumber roomType')
      .populate('employeeId', 'fullName role');

    const [payments, waterSupplies] = await Promise.all([
      Payment.find({ bookingId: req.params.bookingId }).sort({ paymentDate: 1 }),
      WaterBottleSupply.find({ bookingId: req.params.bookingId }).sort({ suppliedAt: 1 }),
    ]);

    res.status(200).json({
      success: true,
      data: { invoice, payments, waterSupplies },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const createInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const { bookingId } = req.body;
    const summary = await syncStayAndInvoiceBilling(bookingId, {
      employeeId: res.locals.user?._id,
    });

    if (!summary) {
      res.status(404).json({ success: false, message: 'Stay not found' });
      return;
    }

    res.status(201).json({
      success: true,
      message: 'Invoice generated successfully',
      data: { invoice: summary.invoice },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const updateInvoice = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      res.status(404).json({ success: false, message: 'Invoice not found' });
      return;
    }

    const { status, method } = req.body;
    if (status) invoice.status = status;
    if (method) invoice.method = method;
    await invoice.save();

    res.status(200).json({
      success: true,
      message: 'Invoice updated successfully',
      data: { invoice },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const deleteInvoice = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const invoice = await Invoice.findByIdAndDelete(req.params.id);
    if (!invoice) {
      res.status(404).json({ success: false, message: 'Invoice not found' });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Invoice deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
