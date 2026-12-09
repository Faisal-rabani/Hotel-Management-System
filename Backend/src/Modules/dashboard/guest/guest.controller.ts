import { Request, Response } from 'express';
import { Guest, IGuest } from '../../../DB/Models/guest.model.js';
import { Room } from '../../../DB/Models/room.model.js';
import { Booking } from '../../../DB/Models/booking.model.js';
import { Payment } from '../../../DB/Models/payment.model.js';
import { WaterBottleSupply } from '../../../DB/Models/waterBottle.model.js';

export const getAllGuests = async (req: Request, res: Response): Promise<void> => {
  try {
    const guests = await Guest.find()
      .populate('assignedRoomId', 'roomId roomNumber roomType status')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      count: guests.length,
      data: { guests },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getGuestById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const guest = await Guest.findById(req.params.id).populate('assignedRoomId', 'roomId roomNumber roomType status');
    if (!guest) {
      res.status(404).json({ success: false, message: 'Guest not found' });
      return;
    }

    res.status(200).json({
      success: true,
      data: { guest },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getGuestStayHistory = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const guest = await Guest.findById(req.params.id).populate('assignedRoomId', 'roomId roomNumber roomType');
    if (!guest) {
      res.status(404).json({ success: false, message: 'Guest not found' });
      return;
    }

    const [stays, payments, waterSupplies] = await Promise.all([
      Booking.find({ guestId: guest._id })
        .populate('roomId', 'roomId roomNumber roomType')
        .sort({ checkInDate: -1, createdAt: -1 }),
      Payment.find({ guestId: guest._id })
        .populate('roomId', 'roomNumber')
        .sort({ paymentDate: -1, createdAt: -1 }),
      WaterBottleSupply.find({ guestId: guest._id })
        .populate('roomId', 'roomNumber')
        .sort({ suppliedAt: -1, createdAt: -1 }),
    ]);

    res.status(200).json({
      success: true,
      data: { guest, stays, payments, waterSupplies },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const createGuest = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      guestId,
      fullName,
      phone,
      address,
      numberOfGuests,
      assignedRoomId,
      assignedRoomNumber,
      stayPackage,
      stayDuration,
      remarks,
      email,
      nationalId,
    } = req.body;

    if (!fullName || !String(fullName).trim()) {
      res.status(400).json({ success: false, message: 'Full name is required' });
      return;
    }
    if (!phone || !String(phone).trim()) {
      res.status(400).json({ success: false, message: 'Phone number is required' });
      return;
    }

    if (guestId) {
      const existing = await Guest.findOne({ guestId: String(guestId).trim() });
      if (existing) {
        res.status(409).json({ success: false, message: 'Guest ID already exists' });
        return;
      }
    }

    let resolvedRoomNumber = assignedRoomNumber ? String(assignedRoomNumber).trim() : '';
    if (assignedRoomId) {
      const room = await Room.findById(assignedRoomId);
      if (room && !resolvedRoomNumber) {
        resolvedRoomNumber = room.roomNumber;
      }
    }

    const guestPayload: Record<string, unknown> = {
      fullName: String(fullName).trim(),
      phone: String(phone).trim(),
      address: address ? String(address).trim() : '',
      numberOfGuests: numberOfGuests ? Math.max(1, Number(numberOfGuests)) : 1,
      assignedRoomId: assignedRoomId || null,
      assignedRoomNumber: resolvedRoomNumber,
      stayPackage: stayPackage === 'Monthly' ? 'Monthly' : 'Daily',
      stayDuration: stayDuration ? Math.max(1, Number(stayDuration)) : 1,
      remarks: remarks ? String(remarks).trim() : '',
      nationalId: nationalId ? String(nationalId).trim() : '',
      isActive: true,
    };

    if (guestId && String(guestId).trim()) {
      guestPayload.guestId = String(guestId).trim();
    }

    if (email && String(email).trim()) {
      guestPayload.email = String(email).trim().toLowerCase();
    }

    const guest = await Guest.create(guestPayload);
    const populated = await Guest.findById(guest._id).populate('assignedRoomId', 'roomId roomNumber roomType status');

    res.status(201).json({
      success: true,
      message: 'Guest registered successfully',
      data: { guest: populated },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const updateGuest = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const guest = await Guest.findById(req.params.id);
    if (!guest) {
      res.status(404).json({ success: false, message: 'Guest not found' });
      return;
    }

    const {
      guestId,
      fullName,
      phone,
      address,
      numberOfGuests,
      assignedRoomId,
      assignedRoomNumber,
      stayPackage,
      stayDuration,
      remarks,
      email,
      nationalId,
      isActive,
    } = req.body;

    if (guestId && String(guestId).trim() !== guest.guestId) {
      const duplicate = await Guest.findOne({ guestId: String(guestId).trim(), _id: { $ne: guest._id } });
      if (duplicate) {
        res.status(409).json({ success: false, message: 'Guest ID already exists' });
        return;
      }
      guest.guestId = String(guestId).trim();
    }

    if (fullName !== undefined) guest.fullName = String(fullName).trim();
    if (phone !== undefined) guest.phone = String(phone).trim();
    if (address !== undefined) guest.address = String(address).trim();
    if (numberOfGuests !== undefined) guest.numberOfGuests = Math.max(1, Number(numberOfGuests));
    if (stayPackage !== undefined) guest.stayPackage = stayPackage === 'Monthly' ? 'Monthly' : 'Daily';
    if (stayDuration !== undefined) guest.stayDuration = Math.max(1, Number(stayDuration));
    if (remarks !== undefined) guest.remarks = String(remarks).trim();
    if (nationalId !== undefined) guest.nationalId = String(nationalId).trim();
    if (email !== undefined) {
      if (email && String(email).trim()) {
        guest.email = String(email).trim().toLowerCase();
      } else {
        guest.set('email', undefined);
      }
    }
    if (typeof isActive === 'boolean') guest.isActive = isActive;

    if (assignedRoomId !== undefined) {
      guest.assignedRoomId = assignedRoomId || null;
      if (assignedRoomId) {
        const room = await Room.findById(assignedRoomId);
        guest.assignedRoomNumber = room ? room.roomNumber : assignedRoomNumber || '';
      } else {
        guest.assignedRoomNumber = '';
      }
    } else if (assignedRoomNumber !== undefined) {
      guest.assignedRoomNumber = String(assignedRoomNumber).trim();
    }

    await guest.save();
    const populated = await Guest.findById(guest._id).populate('assignedRoomId', 'roomId roomNumber roomType status');

    res.status(200).json({
      success: true,
      message: 'Guest updated successfully',
      data: { guest: populated },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const setGuestActiveStatus = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const guest = await Guest.findByIdAndUpdate(
      req.params.id,
      { isActive: Boolean(req.body.isActive) },
      { new: true }
    );
    if (!guest) {
      res.status(404).json({ success: false, message: 'Guest not found' });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Guest status updated',
      data: { guest },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const deleteGuest = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const activeStay = await Booking.findOne({ guestId: req.params.id, status: 'CheckedIn' });
    if (activeStay) {
      res.status(400).json({
        success: false,
        message: 'Cannot delete a guest with an active checked-in stay',
      });
      return;
    }

    const guest = await Guest.findByIdAndDelete(req.params.id);
    if (!guest) {
      res.status(404).json({ success: false, message: 'Guest not found' });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Guest deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
