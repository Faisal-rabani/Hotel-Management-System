import { Request, Response } from 'express';
import { Booking } from '../../DB/Models/booking.model.js';
import { Room } from '../../DB/Models/room.model.js';
import { Payment } from '../../DB/Models/payment.model.js';
import { Invoice } from '../../DB/Models/invoice.model.js';
import { WaterBottleSupply } from '../../DB/Models/waterBottle.model.js';

const getDayBounds = (date = new Date()) => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

export const getDashboardStats = async (req: Request, res: Response) => {
  try {
    const { start: todayStart, end: todayEnd } = getDayBounds();

    const [
      totalRooms,
      availableRooms,
      occupiedRooms,
      maintenanceRooms,
      todaysCheckIns,
      todaysCheckOuts,
      paymentsAgg,
      pendingInvoicesAgg,
      waterSalesAgg,
      recentStays,
      recentPayments,
      recentWaterSupplies,
    ] = await Promise.all([
      Room.countDocuments(),
      Room.countDocuments({ status: 'Available' }),
      Room.countDocuments({ status: 'Occupied' }),
      Room.countDocuments({ status: 'Maintenance' }),
      Booking.countDocuments({
        checkInDate: { $gte: todayStart, $lte: todayEnd },
        status: { $in: ['CheckedIn', 'CheckedOut', 'Confirmed'] },
      }),
      Booking.countDocuments({
        $or: [
          { actualCheckOutDate: { $gte: todayStart, $lte: todayEnd }, status: 'CheckedOut' },
          { checkOutDate: { $gte: todayStart, $lte: todayEnd }, status: { $in: ['CheckedIn', 'CheckedOut'] } },
        ],
      }),
      Payment.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
      Invoice.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $group: { _id: null, totalPending: { $sum: '$outstandingBalance' } } },
      ]),
      WaterBottleSupply.aggregate([
        { $group: { _id: null, totalAmount: { $sum: '$totalAmount' }, totalBottles: { $sum: '$quantity' } } },
      ]),
      Booking.find()
        .sort({ createdAt: -1 })
        .limit(6)
        .populate('guestId', 'guestId fullName phone')
        .populate('roomId', 'roomId roomNumber roomType status'),
      Payment.find()
        .sort({ paymentDate: -1, createdAt: -1 })
        .limit(5)
        .populate('guestId', 'guestId fullName')
        .populate('roomId', 'roomNumber'),
      WaterBottleSupply.find()
        .sort({ suppliedAt: -1, createdAt: -1 })
        .limit(5)
        .populate('guestId', 'guestId fullName')
        .populate('roomId', 'roomNumber'),
    ]);

    const totalPaymentsReceived = Number(paymentsAgg[0]?.total || 0);
    const pendingPayments = Number(pendingInvoicesAgg[0]?.totalPending || 0);
    const waterBottleSales = Number(waterSalesAgg[0]?.totalAmount || 0);
    const waterBottlesSold = Number(waterSalesAgg[0]?.totalBottles || 0);

    res.status(200).json({
      success: true,
      data: {
        cards: {
          totalRooms,
          availableRooms,
          occupiedRooms,
          maintenanceRooms,
          todaysCheckIns,
          todaysCheckOuts,
          totalPaymentsReceived,
          pendingPayments,
          waterBottleSales,
          waterBottlesSold,
        },
        recentStays,
        recentPayments,
        recentWaterSupplies,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard metrics',
      error: error.message,
    });
  }
};

export const getReportsSummary = async (req: Request, res: Response) => {
  try {
    const [
      staysByStatus,
      paymentsByMethod,
      monthlyPayments,
      monthlyWaterSales,
      topRooms,
    ] = await Promise.all([
      Booking.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 }, totalValue: { $sum: '$totalPrice' } } },
      ]),
      Payment.aggregate([
        { $group: { _id: '$method', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        {
          $group: {
            _id: { $month: '$paymentDate' },
            total: { $sum: '$amount' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      WaterBottleSupply.aggregate([
        {
          $group: {
            _id: { $month: '$suppliedAt' },
            total: { $sum: '$totalAmount' },
            bottles: { $sum: '$quantity' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Booking.aggregate([
        { $match: { status: { $in: ['CheckedIn', 'CheckedOut'] } } },
        { $group: { _id: '$roomId', stays: { $sum: 1 }, revenue: { $sum: '$totalPrice' } } },
        { $sort: { revenue: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'rooms',
            localField: '_id',
            foreignField: '_id',
            as: 'room',
          },
        },
        { $unwind: { path: '$room', preserveNullAndEmptyArrays: true } },
      ]),
    ]);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyTrend = monthNames.map((month, idx) => {
      const m = idx + 1;
      const pay = monthlyPayments.find((p) => p._id === m);
      const water = monthlyWaterSales.find((w) => w._id === m);
      return {
        month,
        payments: Number(pay?.total || 0),
        waterSales: Number(water?.total || 0),
        waterBottles: Number(water?.bottles || 0),
      };
    });

    res.status(200).json({
      success: true,
      data: {
        staysByStatus,
        paymentsByMethod,
        monthlyTrend,
        topRooms,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Error generating reports',
      error: error.message,
    });
  }
};
