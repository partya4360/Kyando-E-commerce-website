const express = require('express');
const { protect } =require('../middlewere/auth');
const { admin } = require('../middlewere/admin');
const { createOrder, getOrders, myOrders, updateOrderStatus, updatePaymentStatus } = require('../controllers/orders');

const router = express.Router();

router.route('/').post(protect, createOrder).get(protect, admin, getOrders);
router.route('/myorders').get(protect, myOrders)
router.route('/:id/status').put(protect, admin, updateOrderStatus);
router.route('/:id/payment-status').put(protect, admin, updatePaymentStatus);

module.exports = router;