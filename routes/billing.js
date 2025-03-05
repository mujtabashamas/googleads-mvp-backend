const express = require('express');
const router = express.Router();
const { createCheckoutSession, getPackages } = require('../controller/billing.controller');
const authorize = require('../middlewares/authorization');

router.post('/checkout', authorize, createCheckoutSession);
router.get('/packages', getPackages);

module.exports = router;