const express = require('express');
const router = express.Router();
const {
  registerUser,
  loginUser,
  checkToken,
  updateUserProfile,
  getResetCode,
  resetPassword,
  changePassword
} = require('../controller/user.controller');
const authorize = require('../middlewares/authorization');

router.post('/register', registerUser);
router.post('/login', loginUser);

router.post('/reset-code', getResetCode);
router.post('/reset-password', resetPassword);

router.put('/profile', authorize, updateUserProfile);
router.get('/me', authorize, checkToken);
router.post('/change-password', authorize, changePassword);

module.exports = router;

// http://localhost:3000/auth/register