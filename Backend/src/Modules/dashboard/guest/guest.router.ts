import express from 'express';
import * as guestController from './guest.controller.js';

const router = express.Router();

router.get('/', guestController.getAllGuests);
router.get('/:id/history', guestController.getGuestStayHistory);
router.get('/:id', guestController.getGuestById);
router.post('/', guestController.createGuest);
router.post('/register', guestController.createGuest);
router.put('/:id/status', guestController.setGuestActiveStatus);
router.put('/:id', guestController.updateGuest);
router.delete('/:id', guestController.deleteGuest);

export default router;
