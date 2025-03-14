const express = require('express');
const router = express.Router();
const accountsController = require('../controller/accounts.controller');
const authorization = require('../middlewares/authorization');

router.get('/', authorization, accountsController.getUserGoogleAccounts);
router.delete('/:id', authorization, accountsController.removeGoogleAccount);
router.get('/:id/refresh', authorization, accountsController.getNewAccessToken);

module.exports = router;