import express from 'express';
import dashboardRoutes from './dashboard/dashboard.routes.js';

const router = express.Router();

router.use('/dashboard', dashboardRoutes);

router.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Hotel Management Control Panel API',
    version: '2.0.0',
    endpoints: {
      auth: '/dashboard/auth',
      stats: '/dashboard/stats',
      reports: '/dashboard/reports',
      rooms: '/dashboard/rooms',
      roomCategories: '/dashboard/room-categories',
      guests: '/dashboard/guests',
      bookings: '/dashboard/bookings',
      waterBottles: '/dashboard/water-bottles',
      payments: '/dashboard/payments',
      invoices: '/dashboard/invoices',
      employees: '/dashboard/employees',
      notifications: '/dashboard/notifications',
    },
  });
});

export default router;
