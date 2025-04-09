const express = require('express');
const router = express.Router();
const { createCheckoutSession, getUserSubscriptions, updateSubscription, cancelSubscription } = require('../controller/billing.controller');
const authorize = require('../middlewares/authorization');



router.post('/checkout', authorize, createCheckoutSession);
router.get('/subscriptions', authorize, getUserSubscriptions);
router.post('/update-subscription', authorize, updateSubscription);
router.delete('/cancel-subscription', authorize, cancelSubscription);


module.exports = router;