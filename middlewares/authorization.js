const jwt = require('jsonwebtoken');
const CONFIG = require('../config');
const userModel = require('../models/user.model');

const authenticate = async (req, res, next) => {
  const token = req.cookies.auth_token;
  console.log(req.cookies);
  if (!token) {
    return res.status(401).json({ message: 'No token provided', data: null, error: true });
  }

  try {
    const decoded = jwt.verify(token, CONFIG.JWT_SECRET); // Verify the token
    console.log(decoded);

    const user = await userModel.findById(decoded.user.id); // Find the user by ID

    if (!user) {
      return res.status(401).json({ message: 'User not found', data: null, error: true });
    }

    req.user = user; // Attach user to request object
    next(); // Proceed to the next middleware or route handler
  } catch (error) {
    console.error('Token verification error:', error);
    return res.status(401).json({ message: 'Invalid token', data: null, error: true });
  }
};

module.exports = authenticate;