import express from 'express';
import * as paymentController from './payment.controller.js';

const router = express.Router();

router.get('/', paymentController.getAllPayments);
router.post('/', paymentController.createPayment);
router.delete('/:id', paymentController.deletePayment);

export default router;
