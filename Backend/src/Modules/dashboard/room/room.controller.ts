import { Request, Response } from 'express';
import { Room, IRoom, RoomStatus } from '../../../DB/Models/room.model.js';
import { RoomCategory } from '../../../DB/Models/roomCategory.model.js';
import { Booking } from '../../../DB/Models/booking.model.js';
import { Guest } from '../../../DB/Models/guest.model.js';
import { Invoice } from '../../../DB/Models/invoice.model.js';
import { Payment } from '../../../DB/Models/payment.model.js';
import { WaterBottleSupply } from '../../../DB/Models/waterBottle.model.js';

export const getAllRooms = async (req: Request, res: Response): Promise<void> => {
  try {
    const rooms = await Room.find()
      .populate('categoryId', 'name basePrice')
      .populate('currentGuestId', 'guestId fullName phone')
      .populate('currentBookingId', 'bookingNumber checkInDate checkOutDate status totalPrice')
      .sort({ roomNumber: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: rooms.length,
      data: { rooms },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getRoomById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const room = await Room.findById(req.params.id)
      .populate('categoryId', 'name basePrice')
      .populate('currentGuestId', 'guestId fullName phone address numberOfGuests')
      .populate('currentBookingId', 'bookingNumber checkInDate checkOutDate status roomCharges waterBottleCharges totalPrice');

    if (!room) {
      res.status(404).json({ success: false, message: 'Room not found' });
      return;
    }

    res.status(200).json({
      success: true,
      data: { room },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getAvailableRooms = async (req: Request, res: Response): Promise<void> => {
  try {
    const rooms = await Room.find({ status: 'Available' as RoomStatus })
      .populate('categoryId', 'name basePrice')
      .sort({ roomNumber: 1 })
      .lean();

    res.status(200).json({
      success: true,
      count: rooms.length,
      data: { rooms },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getRoomOccupancyHistory = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const room = await Room.findById(req.params.id).populate('categoryId', 'name basePrice');
    if (!room) {
      res.status(404).json({ success: false, message: 'Room not found' });
      return;
    }

    const history = await Booking.find({ roomId: room._id })
      .populate('guestId', 'guestId fullName phone numberOfGuests')
      .sort({ checkInDate: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: history.length,
      data: { room, history },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const createRoom = async (req: Request, res: Response): Promise<void> => {
  try {
    const { roomId, roomNumber, roomType, roomCharges, monthlyRate, categoryId, status, floor, notes } = req.body;

    if (!roomNumber || !String(roomNumber).trim()) {
      res.status(400).json({ success: false, message: 'Room number is required' });
      return;
    }

    const existingNumber = await Room.findOne({ roomNumber: String(roomNumber).trim() });
    if (existingNumber) {
      res.status(409).json({ success: false, message: 'Room number already exists' });
      return;
    }

    let resolvedType = roomType ? String(roomType).trim() : '';
    let resolvedCharges = roomCharges !== undefined ? Number(roomCharges) : undefined;

    if (categoryId) {
      const cat = await RoomCategory.findById(categoryId);
      if (cat) {
        if (!resolvedType) resolvedType = cat.name;
        if (resolvedCharges === undefined) resolvedCharges = cat.basePrice;
      }
    }

    const room: IRoom = await Room.create({
      roomId: roomId ? String(roomId).trim() : undefined,
      roomNumber: String(roomNumber).trim(),
      roomType: resolvedType || 'Standard',
      roomCharges: resolvedCharges !== undefined && Number.isFinite(resolvedCharges) ? resolvedCharges : 0,
      monthlyRate: monthlyRate !== undefined && Number.isFinite(Number(monthlyRate)) ? Math.max(0, Number(monthlyRate)) : 0,
      categoryId: categoryId || undefined,
      status: status === 'Maintenance' ? 'Maintenance' : 'Available',
      floor: floor !== undefined ? Number(floor) : 1,
      notes: notes ? String(notes).trim() : '',
    });

    const populated = await Room.findById(room._id).populate('categoryId', 'name basePrice');

    res.status(201).json({
      success: true,
      message: 'Room created successfully',
      data: { room: populated },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const updateRoom = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      res.status(404).json({ success: false, message: 'Room not found' });
      return;
    }

    const { roomId, roomNumber, roomType, roomCharges, monthlyRate, categoryId, status, floor, notes } = req.body;

    if (status && status !== room.status) {
      const activeStay = await Booking.findOne({ roomId: room._id, status: 'CheckedIn' });
      if (activeStay && status !== 'Occupied') {
        res.status(400).json({
          success: false,
          message: 'Cannot change room status while an active guest stay is checked in',
        });
        return;
      }
    }

    if (roomNumber && String(roomNumber).trim() !== room.roomNumber) {
      const duplicate = await Room.findOne({ roomNumber: String(roomNumber).trim(), _id: { $ne: room._id } });
      if (duplicate) {
        res.status(409).json({ success: false, message: 'Room number already exists' });
        return;
      }
      room.roomNumber = String(roomNumber).trim();
    }

    if (roomId !== undefined && String(roomId).trim()) room.roomId = String(roomId).trim();
    if (roomType !== undefined) room.roomType = String(roomType).trim();
    if (roomCharges !== undefined) room.roomCharges = Math.max(0, Number(roomCharges));
    if (monthlyRate !== undefined) room.monthlyRate = Math.max(0, Number(monthlyRate));
    if (categoryId !== undefined) room.categoryId = categoryId || undefined;
    if (status !== undefined) room.status = status;
    if (floor !== undefined) room.floor = Number(floor);
    if (notes !== undefined) room.notes = String(notes).trim();

    await room.save();

    const populated = await Room.findById(room._id)
      .populate('categoryId', 'name basePrice')
      .populate('currentGuestId', 'guestId fullName phone')
      .populate('currentBookingId', 'bookingNumber checkInDate checkOutDate status');

    res.status(200).json({
      success: true,
      message: 'Room updated successfully',
      data: { room: populated },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const deleteRoom = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
  try {
    const room = await Room.findById(req.params.id);
    if (!room) {
      res.status(404).json({ success: false, message: 'Room not found' });
      return;
    }

    const stays = await Booking.find({ roomId: room._id }).select('_id bookingNumber guestId').populate('guestId', 'fullName phone').lean();
    const stayIds = stays.map((s) => s._id);

    // Preserve invoices with snapshot details before deleting the room and its stays
    if (stayIds.length > 0) {
      await Promise.all(
        stays.map((s) => {
          const g = s.guestId as any;
          return Invoice.updateMany(
            { bookingId: s._id },
            {
              $set: {
                roomNumberSnapshot: room.roomNumber,
                stayNumberSnapshot: s.bookingNumber || '',
                ...(g?.fullName ? { guestNameSnapshot: g.fullName } : {}),
                ...(g?.phone ? { guestPhoneSnapshot: g.phone } : {}),
              },
            }
          );
        })
      );
    }

    await Promise.all([
      WaterBottleSupply.deleteMany({
        $or: [{ roomId: room._id }, ...(stayIds.length ? [{ bookingId: { $in: stayIds } }] : [])],
      }),
      Payment.deleteMany({
        $or: [{ roomId: room._id }, ...(stayIds.length ? [{ bookingId: { $in: stayIds } }] : [])],
      }),
      Booking.deleteMany({ roomId: room._id }),
      Guest.updateMany(
        { assignedRoomId: room._id },
        { $set: { assignedRoomId: null, assignedRoomNumber: '' } }
      ),
      Room.findByIdAndDelete(room._id),
    ]);

    res.status(200).json({
      success: true,
      message: `Room ${room.roomNumber} and associated stays, water/tea orders, and payments deleted (invoices preserved)`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
