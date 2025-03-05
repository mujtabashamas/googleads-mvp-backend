const express = require('express');
const router = express.Router();
const billingController = require('../controller/billing.controller');
const { authorize } = require('../middlewares/authorization');

router.post('/checkout', authorize, billingController.createCheckoutSession);

router.get('/packages', getPackages);
module.exports = router;