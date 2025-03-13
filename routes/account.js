const express = require('express');
const router = express.Router();
const accountsController = require('../controller/accounts.controller');

router.get('/accounts', accountsController.getUserGoogleAccounts);
router.delete('/accounts/:id', accountsController.removeGoogleAccount);
router.get('/accounts/:id/refresh', accountsController.getNewAccessToken);

module.exports = router;