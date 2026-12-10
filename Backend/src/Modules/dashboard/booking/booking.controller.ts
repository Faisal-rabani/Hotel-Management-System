import { Request, Response } from 'express';
import { Booking, IBooking, backfillMissingBookingNumbers, ensureBookingNumber } from '../../../DB/Models/booking.model.js';
import { Room } from '../../../DB/Models/room.model.js';
import { Guest } from '../../../DB/Models/guest.model.js';
import { Invoice, PaymentMethod } from '../../../DB/Models/invoice.model.js';
import { Payment } from '../../../DB/Models/payment.model.js';
import { WaterBottleSupply } from '../../../DB/Models/waterBottle.model.js';
import { syncStayAndInvoiceBilling } from '../../../utils/billing.js';

const parseDateTime = (value: string | Date, label: string): Date => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ${label}`);
  }
  return date;
};

export const getAllBookings = async (req: Request, res: Response): Promise<void> => {
  try {
    const { status } = req.query;
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;

    const bookings = await Booking.find(filter)
      .populate('guestId', 'guestId fullName phone address numberOfGuests remarks')
      .populate('roomId', 'roomId roomNumber roomType roomCharges status')
      .sort({ checkInDate: -1, createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: bookings.length,
      data: { bookings },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getActiveStays = async (req: Request, res: Response): Promise<void> => {
  try {
    const stays = await Booking.find({ status: 'CheckedIn' })
      .populate('guestId', 'guestId fullName phone address numberOfGuests remarks')
      .populate('roomId', 'roomId roomNumber roomType roomCharges status')
      .sort({ checkInDate: -1 })
      .lean();

    if (stays.length === 0) {
      res.status(200).json({ success: true, count: 0, data: { stays: [] } });
      return;
    }

    const stayIds = stays.map((s) => s._id);
    const [invoices, payments, waterSupplies] = await Promise.all([
      Invoice.find({ bookingId: { $in: stayIds } }).lean(),
      Payment.find({ bookingId: { $in: stayIds } }).sort({ paymentDate: -1, createdAt: -1 }).lean(),
      WaterBottleSupply.find({ bookingId: { $in: stayIds } }).sort({ suppliedAt: -1, createdAt: -1 }).lean(),
    ]);

    const invoiceByStay = new Map<string, (typeof invoices)[0]>();
    for (const inv of invoices) invoiceByStay.set(String(inv.bookingId), inv);

    const paymentsByStay = new Map<string, typeof payments>();
    for (const p of payments) {
      const k = String(p.bookingId);
      const list = paymentsByStay.get(k) || [];
      list.push(p);
      paymentsByStay.set(k, list);
    }

    const suppliesByStay = new Map<string, typeof waterSupplies>();
    for (const w of waterSupplies) {
      const k = String(w.bookingId);
      const list = suppliesByStay.get(k) || [];
      list.push(w);
      suppliesByStay.set(k, list);
    }

    const enriched = stays.map((stay) => {
      const id = String(stay._id);
      return {
        ...stay,
        invoice: invoiceByStay.get(id) || null,
        payments: paymentsByStay.get(id) || [],
        waterSupplies: suppliesByStay.get(id) || [],
      };
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: { stays: enriched },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getBookingById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('guestId')
      .populate('roomId');

    if (!booking) {
      res.status(404).json({ success: false, message: 'Stay not found' });
      return;
    }

    const bookingWithNumber = await ensureBookingNumber(booking);
    const [invoice, payments, waterSupplies] = await Promise.all([
      Invoice.findOne({ bookingId: booking._id }),
      Payment.find({ bookingId: booking._id }).populate('recordedBy', 'fullName role').sort({ paymentDate: -1 }),
      WaterBottleSupply.find({ bookingId: booking._id }).populate('recordedBy', 'fullName role').sort({ suppliedAt: -1 }),
    ]);

    res.status(200).json({
      success: true,
      data: { booking: bookingWithNumber, invoice, payments, waterSupplies },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getBookingByNumber = async (req: Request<{ bookingNumber: string }>, res: Response): Promise<void> => {
  try {
    const bookingNumber = String(req.params.bookingNumber || '').trim();
    if (!/^\d{4}$/.test(bookingNumber)) {
      res.status(400).json({ success: false, message: 'Stay ID must be exactly 4 digits' });
      return;
    }

    const booking = await Booking.findOne({ bookingNumber })
      .populate('guestId', 'guestId fullName phone address numberOfGuests')
      .populate('roomId', 'roomId roomNumber roomType roomCharges status');

    if (!booking) {
      res.status(404).json({ success: false, message: 'Stay not found' });
      return;
    }

    const invoice = await Invoice.findOne({ bookingId: booking._id });
    res.status(200).json({
      success: true,
      data: { booking, invoice },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

/**
 * Check-in a guest into an available room.
 * Supports selecting an existing guestId OR registering a new guest inline via guestData.
 * Prevents duplicate active stays in the same room.
 */
export const createCheckIn = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      guestId,
      guestData,
      roomId,
      checkInDate,
      checkOutDate,
      stayPackage,
      stayDuration,
      unitRate,
      roomCharges,
      totalPrice,
      numberOfGuests,
      specialRequests,
      advancePayment,
      paymentMethod,
      paymentReference,
      paymentRemarks,
    } = req.body;

    const room = await Room.findById(roomId).populate('categoryId', 'basePrice');
    if (!room) {
      res.status(404).json({ success: false, message: 'Room not found' });
      return;
    }

    if (room.status !== 'Available') {
      res.status(400).json({
        success: false,
        message: `Room ${room.roomNumber} is currently ${room.status} and cannot be assigned`,
      });
      return;
    }

    const existingActiveStay = await Booking.findOne({ roomId: room._id, status: 'CheckedIn' });
    if (existingActiveStay) {
      res.status(409).json({
        success: false,
        message: `Room ${room.roomNumber} already has an active checked-in stay (#${existingActiveStay.bookingNumber})`,
      });
      return;
    }

    let resolvedGuestId = guestId;
    if (!resolvedGuestId && guestData) {
      if (!guestData.fullName || !guestData.phone) {
        res.status(400).json({ success: false, message: 'Guest full name and phone are required' });
        return;
      }
      const createdGuest = await Guest.create({
        guestId: guestData.guestId || undefined,
        fullName: String(guestData.fullName).trim(),
        phone: String(guestData.phone).trim(),
        address: guestData.address ? String(guestData.address).trim() : '',
        numberOfGuests: Number(guestData.numberOfGuests || numberOfGuests || 1),
        assignedRoomId: room._id,
        assignedRoomNumber: room.roomNumber,
        remarks: guestData.remarks ? String(guestData.remarks).trim() : '',
      });
      resolvedGuestId = createdGuest._id;
    }

    const guest = await Guest.findById(resolvedGuestId);
    if (!guest) {
      res.status(404).json({ success: false, message: 'Guest not found' });
      return;
    }

    const parsedCheckIn = checkInDate ? parseDateTime(checkInDate, 'check-in date/time') : new Date();
    const parsedCheckOut = checkOutDate
      ? parseDateTime(checkOutDate, 'expected check-out date/time')
      : new Date(parsedCheckIn.getTime() + 24 * 60 * 60 * 1000);

    if (parsedCheckOut.getTime() <= parsedCheckIn.getTime()) {
      res.status(400).json({
        success: false,
        message: 'Expected check-out date and time must be after check-in date and time',
      });
      return;
    }

    const fallbackCharge =
      room.roomCharges > 0
        ? room.roomCharges
        : Number((room.categoryId as any)?.basePrice || 0);
    const resolvedPackage = stayPackage === 'Monthly' ? 'Monthly' : 'Daily';
    const resolvedDuration = Math.max(1, Number(stayDuration || 1));
    const baseUnitRate =
      unitRate !== undefined
        ? Math.max(0, Number(unitRate))
        : resolvedPackage === 'Monthly'
          ? Number(room.monthlyRate || 0)
          : fallbackCharge;

    const resolvedRoomCharges =
      roomCharges !== undefined
        ? Math.max(0, Number(roomCharges))
        : totalPrice !== undefined
          ? Math.max(0, Number(totalPrice))
          : baseUnitRate * resolvedDuration;

    const employeeId = res.locals.user?._id;

    const booking: IBooking = await Booking.create({
      guestId: guest._id,
      roomId: room._id,
      checkInDate: parsedCheckIn,
      checkOutDate: parsedCheckOut,
      status: 'CheckedIn',
      stayPackage: resolvedPackage,
      stayDuration: resolvedDuration,
      unitRate: baseUnitRate,
      roomCharges: resolvedRoomCharges,
      waterBottleCharges: 0,
      totalPrice: resolvedRoomCharges,
      numberOfGuests: Number(numberOfGuests || guest.numberOfGuests || 1),
      paymentStatus: 'Pending',
      specialRequests: specialRequests ? String(specialRequests).trim() : '',
      checkedInBy: employeeId,
    });

    await Room.findByIdAndUpdate(room._id, {
      status: 'Occupied',
      currentGuestId: guest._id,
      currentBookingId: booking._id,
    });

    await Guest.findByIdAndUpdate(guest._id, {
      assignedRoomId: room._id,
      assignedRoomNumber: room.roomNumber,
      numberOfGuests: Number(numberOfGuests || guest.numberOfGuests || 1),
    });

    const advance = Number(advancePayment || 0);
    const method: PaymentMethod = ['Cash', 'UPI', 'Bank Transfer'].includes(paymentMethod)
      ? paymentMethod
      : 'Cash';

    if (advance > 0) {
      await Payment.create({
        guestId: guest._id,
        bookingId: booking._id,
        roomId: room._id,
        amount: advance,
        method,
        paymentDate: parsedCheckIn,
        reference: paymentReference ? String(paymentReference).trim() : '',
        remarks: paymentRemarks ? String(paymentRemarks).trim() : 'Advance payment at check-in',
        isAdvance: true,
        recordedBy: employeeId,
      });
    }

    const billing = await syncStayAndInvoiceBilling(booking._id.toString(), {
      roomCharges: resolvedRoomCharges,
      employeeId,
      defaultMethod: method,
    });

    const populatedBooking = await Booking.findById(booking._id)
      .populate('guestId', 'guestId fullName phone address numberOfGuests')
      .populate('roomId', 'roomId roomNumber roomType roomCharges status');

    res.status(201).json({
      success: true,
      message: `Guest checked into Room ${room.roomNumber} successfully`,
      data: {
        booking: populatedBooking,
        invoice: billing?.invoice || null,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

/**
 * Complete guest check-out, calculate final bill (room + water bottle charges),
 * optionally record a final manual payment, and free the room while preserving history.
 */
export const completeCheckOut = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const stay = await Booking.findById(req.params.id);
    if (!stay) {
      res.status(404).json({ success: false, message: 'Stay not found' });
      return;
    }

    if (stay.status === 'CheckedOut') {
      res.status(400).json({ success: false, message: 'Guest is already checked out' });
      return;
    }

    if (stay.status === 'Cancelled') {
      res.status(400).json({ success: false, message: 'Cannot check out a cancelled stay' });
      return;
    }

    const { actualCheckOutDate, roomCharges, completedDays, finalPayment } = req.body;
    const employeeId = res.locals.user?._id;
    const checkOutTime = actualCheckOutDate
      ? parseDateTime(actualCheckOutDate, 'actual check-out date/time')
      : new Date();

    if (checkOutTime.getTime() < stay.checkInDate.getTime()) {
      res.status(400).json({
        success: false,
        message: 'Actual check-out date/time cannot be before check-in date/time',
      });
      return;
    }

    if (roomCharges !== undefined) {
      stay.roomCharges = Math.max(0, Number(roomCharges));
    }
    if (completedDays !== undefined) {
      stay.completedDays = Math.max(0, Number(completedDays));
    } else if (!stay.completedDays) {
      stay.completedDays = stay.stayDuration || 1;
    }

    if (finalPayment && Number(finalPayment.amount) > 0) {
      const method: PaymentMethod = ['Cash', 'UPI', 'Bank Transfer'].includes(finalPayment.method)
        ? finalPayment.method
        : 'Cash';

      await Payment.create({
        guestId: stay.guestId,
        bookingId: stay._id,
        roomId: stay.roomId,
        amount: Number(finalPayment.amount),
        method,
        paymentDate: checkOutTime,
        reference: finalPayment.reference ? String(finalPayment.reference).trim() : '',
        remarks: finalPayment.remarks ? String(finalPayment.remarks).trim() : 'Final settlement at check-out',
        isAdvance: false,
        recordedBy: employeeId,
      });
    }

    stay.actualCheckOutDate = checkOutTime;
    stay.status = 'CheckedOut';
    stay.checkedOutBy = employeeId;
    await stay.save();

    const billing = await syncStayAndInvoiceBilling(stay._id.toString(), {
      roomCharges: stay.roomCharges,
      employeeId,
    });

    await Room.findByIdAndUpdate(stay.roomId, {
      status: 'Available',
      currentGuestId: null,
      currentBookingId: null,
    });

    await Guest.findByIdAndUpdate(stay.guestId, {
      assignedRoomId: null,
      assignedRoomNumber: '',
    });

    const populated = await Booking.findById(stay._id)
      .populate('guestId', 'guestId fullName phone address')
      .populate('roomId', 'roomId roomNumber roomType status');

    res.status(200).json({
      success: true,
      message: 'Guest checked out and final bill generated successfully',
      data: {
        booking: populated,
        invoice: billing?.invoice || null,
        summary: {
          roomCharges: billing?.roomCharges || 0,
          waterBottleCharges: billing?.waterBottleCharges || 0,
          teaCharges: billing?.teaCharges || 0,
          totalAmount: billing?.totalAmount || 0,
          paidAmount: billing?.paidAmount || 0,
          outstandingBalance: billing?.outstandingBalance || 0,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const updateBooking = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const stay = await Booking.findById(req.params.id).populate('roomId', 'roomCharges monthlyRate');
    if (!stay) {
      res.status(404).json({ success: false, message: 'Stay not found' });
      return;
    }

    const {
      checkInDate,
      checkOutDate,
      stayPackage,
      stayDuration,
      completedDays,
      unitRate,
      roomCharges,
      specialRequests,
      numberOfGuests,
    } = req.body;

    if (checkInDate) stay.checkInDate = parseDateTime(checkInDate, 'check-in date');
    if (stayPackage !== undefined) {
      stay.stayPackage = stayPackage === 'Monthly' ? 'Monthly' : 'Daily';
    }
    if (stayDuration !== undefined) {
      stay.stayDuration = Math.max(1, Number(stayDuration));
    }
    if (completedDays !== undefined) {
      stay.completedDays = Math.max(0, Number(completedDays));
    }

    const roomDoc = stay.roomId as any;
    if (unitRate !== undefined) {
      stay.unitRate = Math.max(0, Number(unitRate));
    } else if (!stay.unitRate && roomDoc) {
      stay.unitRate =
        stay.stayPackage === 'Monthly'
          ? Number(roomDoc.monthlyRate || Number(roomDoc.roomCharges || 0) * 30)
          : Number(roomDoc.roomCharges || 0);
    }

    if (checkOutDate) {
      stay.checkOutDate = parseDateTime(checkOutDate, 'check-out date');
    } else if (stayDuration !== undefined || stayPackage !== undefined) {
      const nextOut = new Date(stay.checkInDate);
      if (stay.stayPackage === 'Monthly') {
        nextOut.setMonth(nextOut.getMonth() + stay.stayDuration);
      } else {
        nextOut.setDate(nextOut.getDate() + stay.stayDuration);
      }
      stay.checkOutDate = nextOut;
    }

    if (roomCharges !== undefined) {
      stay.roomCharges = Math.max(0, Number(roomCharges));
    } else if ((stayDuration !== undefined || stayPackage !== undefined || unitRate !== undefined) && stay.unitRate > 0) {
      stay.roomCharges = stay.unitRate * stay.stayDuration;
    }

    if (specialRequests !== undefined) stay.specialRequests = String(specialRequests).trim();
    if (numberOfGuests !== undefined) stay.numberOfGuests = Math.max(1, Number(numberOfGuests));

    await stay.save();
    const billing = await syncStayAndInvoiceBilling(stay._id.toString());

    res.status(200).json({
      success: true,
      message: 'Stay updated successfully',
      data: { booking: billing?.booking || stay, invoice: billing?.invoice || null },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const cancelBooking = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const stay = await Booking.findById(req.params.id);
    if (!stay) {
      res.status(404).json({ success: false, message: 'Stay not found' });
      return;
    }

    if (stay.status === 'CheckedOut') {
      res.status(400).json({ success: false, message: 'Cannot cancel a completed stay' });
      return;
    }

    stay.status = 'Cancelled';
    stay.cancelledAt = new Date();
    stay.cancelReason = req.body.cancelReason || 'Cancelled by staff';
    await stay.save();

    await Room.findByIdAndUpdate(stay.roomId, {
      status: 'Available',
      currentGuestId: null,
      currentBookingId: null,
    });

    await Guest.findByIdAndUpdate(stay.guestId, {
      assignedRoomId: null,
      assignedRoomNumber: '',
    });

    await Invoice.findOneAndUpdate({ bookingId: stay._id }, { status: 'Cancelled' });

    res.status(200).json({
      success: true,
      message: 'Stay cancelled successfully',
      data: { booking: stay },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const deleteBooking = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const stay = await Booking.findById(req.params.id);
    if (!stay) {
      res.status(404).json({ success: false, message: 'Stay not found' });
      return;
    }

    if (stay.status === 'CheckedIn') {
      res.status(400).json({ success: false, message: 'Check out or cancel an active stay before deleting' });
      return;
    }

    await Promise.all([
      Invoice.deleteMany({ bookingId: stay._id }),
      Payment.deleteMany({ bookingId: stay._id }),
      WaterBottleSupply.deleteMany({ bookingId: stay._id }),
      stay.deleteOne(),
    ]);

    res.status(200).json({
      success: true,
      message: 'Stay record deleted',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
