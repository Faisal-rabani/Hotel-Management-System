import express from 'express';
import * as waterBottleController from './waterBottle.controller.js';

const router = express.Router();

router.get('/', waterBottleController.getAllWaterBottleSupplies);
router.post('/', waterBottleController.createWaterBottleSupply);
router.delete('/:id', waterBottleController.deleteWaterBottleSupply);

export default router;
