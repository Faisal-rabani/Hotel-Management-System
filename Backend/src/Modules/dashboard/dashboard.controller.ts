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
      suppliesByTypeAgg,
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
        {
          $group: {
            _id: { $ifNull: ['$serviceType', 'Water Bottle'] },
            totalAmount: { $sum: '$totalAmount' },
            totalQuantity: { $sum: '$quantity' },
          },
        },
      ]),
      Booking.find()
        .sort({ createdAt: -1 })
        .limit(6)
        .populate('guestId', 'guestId fullName phone')
        .populate('roomId', 'roomId roomNumber roomType status')
        .lean(),
      Payment.find()
        .sort({ paymentDate: -1, createdAt: -1 })
        .limit(5)
        .populate('guestId', 'guestId fullName')
        .populate('roomId', 'roomNumber')
        .lean(),
      WaterBottleSupply.find()
        .sort({ suppliedAt: -1, createdAt: -1 })
        .limit(5)
        .populate('guestId', 'guestId fullName')
        .populate('roomId', 'roomNumber')
        .lean(),
    ]);

    let waterBottleSales = 0;
    let waterBottlesSold = 0;
    let teaSales = 0;
    let teaCupsSold = 0;

    for (const row of suppliesByTypeAgg) {
      if (row._id === 'Tea') {
        teaSales += Number(row.totalAmount || 0);
        teaCupsSold += Number(row.totalQuantity || 0);
      } else {
        waterBottleSales += Number(row.totalAmount || 0);
        waterBottlesSold += Number(row.totalQuantity || 0);
      }
    }

    const totalPaymentsReceived = Number(paymentsAgg[0]?.total || 0);
    const pendingPayments = Number(pendingInvoicesAgg[0]?.totalPending || 0);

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
          teaSales,
          teaCupsSold,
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
      monthlyExtraSales,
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
            _id: {
              month: { $month: '$suppliedAt' },
              serviceType: { $ifNull: ['$serviceType', 'Water Bottle'] },
            },
            total: { $sum: '$totalAmount' },
            qty: { $sum: '$quantity' },
          },
        },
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
      const pay = monthlyPayments.find((p: any) => p._id === m);
      const water = monthlyExtraSales.find((w: any) => w._id.month === m && w._id.serviceType === 'Water Bottle');
      const tea = monthlyExtraSales.find((w: any) => w._id.month === m && w._id.serviceType === 'Tea');
      return {
        month,
        payments: Number(pay?.total || 0),
        waterSales: Number(water?.total || 0),
        waterBottles: Number(water?.qty || 0),
        teaSales: Number(tea?.total || 0),
        teaCups: Number(tea?.qty || 0),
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
