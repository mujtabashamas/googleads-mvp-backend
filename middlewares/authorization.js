const jwt = require("jsonwebtoken");
const CONFIG = require("../config");
const userModel = require("../models/user.model");

const authorize = async (req, res, next) => {
  const token = req.cookies.auth_token;
  if (!token) {
    return res
      .status(401)
      .json({ message: "No token provided", data: null, error: true });
  }

  try {
    const decoded = jwt.verify(token, CONFIG.JWT_SECRET); // Verify the token

    const user = await userModel.findById(decoded.user.id); // Find the user by ID

    if (!user) {
      return res
        .status(401)
        .json({ message: "User not found", data: null, error: true });
    }

    // Check if user is blocked
    if (user.isBlocked) {
      return res.status(403).json({
        message: "Your account has been blocked. Please contact support.",
        data: null,
        error: true,
      });
    }

    req.user = user; // Attach user to request object
    next(); // Proceed to the next middleware or route handler
  } catch (error) {
    console.error("Token verification error:", error);
    return res
      .status(401)
      .json({ message: "Invalid token", data: null, error: true });
  }
};

const authorizeAdmin = async (req, res, next) => {
  try {
    // First authenticate the user
    await authorize(req, res, () => {
      // Check if user is an admin
      if (!req.user.isAdmin) {
        return res.status(403).json({
          message: "Access denied. Admin privileges required.",
          data: null,
          error: true,
        });
      }
      next();
    });
  } catch (error) {
    console.error("Admin authorization error:", error);
    return res.status(500).json({
      message: "Error during admin authorization",
      data: null,
      error: error.message,
    });
  }
};

module.exports = {
  authorize,
  authorizeAdmin,
};
