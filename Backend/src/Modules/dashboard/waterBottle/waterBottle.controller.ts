import { Request, Response } from 'express';
import { WaterBottleSupply } from '../../../DB/Models/waterBottle.model.js';
import { Booking } from '../../../DB/Models/booking.model.js';
import { syncStayAndInvoiceBilling } from '../../../utils/billing.js';

export const getAllWaterBottleSupplies = async (req: Request, res: Response): Promise<void> => {
  try {
    const { bookingId, roomId } = req.query;
    const filter: Record<string, unknown> = {};
    if (bookingId) filter.bookingId = bookingId;
    if (roomId) filter.roomId = roomId;

    const supplies = await WaterBottleSupply.find(filter)
      .populate('bookingId', 'bookingNumber status checkInDate checkOutDate')
      .populate('guestId', 'guestId fullName phone')
      .populate('roomId', 'roomId roomNumber roomType')
      .populate('recordedBy', 'fullName role')
      .sort({ suppliedAt: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: supplies.length,
      data: { supplies },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const createWaterBottleSupply = async (req: Request, res: Response): Promise<void> => {
  try {
    const { bookingId, roomId, quantity, unitPrice, suppliedAt, remarks } = req.body;

    const qty = Number(quantity);
    const price = Number(unitPrice);

    if (!Number.isFinite(qty) || qty < 1) {
      res.status(400).json({ success: false, message: 'Quantity must be at least 1' });
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      res.status(400).json({ success: false, message: 'Unit price must be 0 or greater' });
      return;
    }

    let stay = bookingId ? await Booking.findById(bookingId) : null;
    if (!stay && roomId) {
      stay = await Booking.findOne({ roomId, status: 'CheckedIn' }).sort({ createdAt: -1 });
    }

    if (!stay) {
      res.status(404).json({ success: false, message: 'Active guest stay not found' });
      return;
    }

    if (stay.status !== 'CheckedIn') {
      res.status(400).json({
        success: false,
        message: 'Water bottle supplies can only be added to an active (Checked-In) stay',
      });
      return;
    }

    const totalAmount = qty * price;
    const recordedBy = res.locals.user?._id;

    const supply = await WaterBottleSupply.create({
      bookingId: stay._id,
      guestId: stay.guestId,
      roomId: stay.roomId,
      quantity: qty,
      unitPrice: price,
      totalAmount,
      suppliedAt: suppliedAt ? new Date(suppliedAt) : new Date(),
      remarks: remarks ? String(remarks).trim() : '',
      recordedBy,
    });

    const billing = await syncStayAndInvoiceBilling(stay._id.toString(), { employeeId: recordedBy });

    const populated = await WaterBottleSupply.findById(supply._id)
      .populate('bookingId', 'bookingNumber status')
      .populate('guestId', 'guestId fullName phone')
      .populate('roomId', 'roomId roomNumber roomType')
      .populate('recordedBy', 'fullName role');

    res.status(201).json({
      success: true,
      message: 'Water bottle supply recorded successfully',
      data: {
        supply: populated,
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

export const deleteWaterBottleSupply = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const supply = await WaterBottleSupply.findById(req.params.id);
    if (!supply) {
      res.status(404).json({ success: false, message: 'Water bottle supply record not found' });
      return;
    }

    const stay = await Booking.findById(supply.bookingId);
    if (stay && stay.status === 'CheckedOut') {
      res.status(400).json({
        success: false,
        message: 'Cannot delete supply record after guest check-out',
      });
      return;
    }

    await supply.deleteOne();
    await syncStayAndInvoiceBilling(supply.bookingId.toString());

    res.status(200).json({
      success: true,
      message: 'Water bottle supply record deleted',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
