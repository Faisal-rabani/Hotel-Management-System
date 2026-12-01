import express from 'express';
import * as bookingController from './booking.controller.js';

const router = express.Router();

router.get('/', bookingController.getAllBookings);
router.get('/active', bookingController.getActiveStays);
router.get('/number/:bookingNumber', bookingController.getBookingByNumber);
router.get('/:id', bookingController.getBookingById);
router.post('/', bookingController.createCheckIn);
router.post('/check-in', bookingController.createCheckIn);
router.post('/:id/check-out', bookingController.completeCheckOut);
router.put('/:id', bookingController.updateBooking);
router.put('/:id/cancel', bookingController.cancelBooking);
router.delete('/:id', bookingController.deleteBooking);

export default router;
