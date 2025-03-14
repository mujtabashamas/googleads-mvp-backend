const express = require('express');
const router = express.Router();
const accountsController = require('../controller/accounts.controller');

router.get('/', accountsController.getUserGoogleAccounts);
router.delete('/:id', accountsController.removeGoogleAccount);
router.get('/:id/refresh', accountsController.getNewAccessToken);

module.exports = router;