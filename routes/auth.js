const express = require('express');
const passport = require('passport');
const router = express.Router();

router.get('/google',
  passport.authenticate('google', {
    scope: ['profile', 'email', 'https://www.googleapis.com/auth/adwords'],
    session: false
  })
);

router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: '/login', session: false }),
  (req, res) => {
    // You can redirect to your frontend, or show a success message
    res.send('Google account linked successfully!');
  }
);

module.exports = router;
