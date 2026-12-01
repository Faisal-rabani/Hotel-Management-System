import express from 'express';
import { allowTo, protect } from '../../utils/auth.middleware.js';
import authRouter from './auth/auth.router.js';
import guestRouter from './guest/guest.router.js';
import employeeRouter from './employee/employee.router.js';
import roomCategoryRouter from './roomCategory/roomCategory.router.js';
import roomRouter from './room/room.router.js';
import bookingRouter from './booking/booking.router.js';
import waterBottleRouter from './waterBottle/waterBottle.router.js';
import paymentRouter from './payment/payment.router.js';
import invoiceRouter from './invoice/invoice.router.js';
import notificationRouter from './notification/notification.router.js';
import { getDashboardStats, getReportsSummary } from './dashboard.controller.js';

const router = express.Router();

// Public staff authentication routes
router.use('/auth', authRouter);

// All internal control panel routes require valid staff JWT
router.use(protect, allowTo('Admin', 'Manager', 'Receptionist', 'Service'));

// Dashboard & Reports
router.get('/stats', getDashboardStats);
router.get('/reports', getReportsSummary);

// Core Hotel Operations (Admin, Manager, Receptionist)
router.use('/rooms', allowTo('Admin', 'Manager', 'Receptionist'), roomRouter);
router.use('/room-categories', allowTo('Admin', 'Manager', 'Receptionist'), roomCategoryRouter);
router.use('/guests', allowTo('Admin', 'Manager', 'Receptionist'), guestRouter);
router.use('/bookings', allowTo('Admin', 'Manager', 'Receptionist'), bookingRouter);
router.use('/water-bottles', allowTo('Admin', 'Manager', 'Receptionist', 'Service'), waterBottleRouter);
router.use('/payments', allowTo('Admin', 'Manager', 'Receptionist'), paymentRouter);
router.use('/invoices', allowTo('Admin', 'Manager', 'Receptionist'), invoiceRouter);
router.use('/notifications', notificationRouter);

// Staff & Settings (Admin, Manager)
router.use('/employees', allowTo('Admin', 'Manager'), employeeRouter);

export default router;
