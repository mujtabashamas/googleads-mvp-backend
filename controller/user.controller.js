const User = require("../models/user.model");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const CONFIG = require("../config");
const GoogleAccount = require("../models/googleAccount.model");
const { getUserResponseModal } = require("../utils/types");

// Register a new user
const registerUser = async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const existingUser = await User.findOne({ email });
    if (existingUser)
      return res.status(400).json({
        message: "User already exists",
        data: null,
        error: "User already exists",
      });

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      username,
      email,
      password: hashedPassword,
    });

    const token = jwt.sign({ user: { id: newUser._id } }, CONFIG.JWT_SECRET, {
      expiresIn: CONFIG.JWT_EXPIRATION,
    });
    const tokenExpiry = new Date(
      Date.now() + parseInt(CONFIG.JWT_EXPIRATION) * 1000
    );

    res.cookie("auth_token", token, {
      domain: CONFIG.NODE_ENV === "development" ? "localhost" : "example.com",
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res.status(201).json({
      message: "User registered successfully",
      data: { user: getUserResponseModal(newUser), token, tokenExpiry },
      error: null,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      message: "Server error",
      data: null,
      error: err.message,
    });
  }
};

// Log in an existing user
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user)
      return res.status(404).json({
        message: "Invalid credentials",
        data: null,
        error: "Invalid credentials",
      });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(400).json({
        message: "Invalid credentials",
        data: null,
        error: "Invalid credentials",
      });

    const token = jwt.sign({ user: { id: user._id } }, CONFIG.JWT_SECRET, {
      expiresIn: CONFIG.JWT_EXPIRATION,
    });
    const days = parseInt(CONFIG.JWT_EXPIRATION);
    const tokenExpiry = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    user.lastLogin = new Date();
    await user.save();

    res.cookie("auth_token", token, {
      domain: CONFIG.NODE_ENV === "development" ? "localhost" : "example.com",
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 1000 * 60 * 60 * 24,
    });

    return res.status(200).json({
      message: "Login successful",
      data: {
        token,
        user: getUserResponseModal(user),
        tokenExpiry,
      },
      error: null,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      message: "Server error",
      data: null,
      error: err.message,
    });
  }
};

const checkToken = async (req, res) => {
  if (req.user) {
    return res.status(200).json({
      message: "Token is valid",
      data: { user: getUserResponseModal(req.user) },
      error: null,
    });
  }

  return res
    .status(401)
    .json({ message: "Unauthorized", data: null, error: "Unauthorized" });
};

// Update the user's profile
const updateUserProfile = async (req, res) => {
  try {
    const { username, email, firstName, lastName, phone, image } = req.body;

    if (!email && !username) {
      return res.status(400).json({
        message: "Email or username is required",
        data: null,
        error: "Email or username is required",
      });
    }

    // Check if email exists, excluding the current user's email
    if (email) {
      const emailCheck = await User.findOne({
        email,
        _id: { $ne: req.user.id }, // Exclude current user
      });

      if (emailCheck) {
        return res.status(400).json({
          message: "Email already exists",
          data: null,
          error: "Email already exists",
        });
      }
    }

    // Check if username exists, excluding the current user's username
    if (username) {
      const usernameCheck = await User.findOne({
        username,
        _id: { $ne: req.user.id }, // Exclude current user
      });

      if (usernameCheck) {
        return res.status(400).json({
          message: "Username already exists",
          data: null,
          error: "Username already exists",
        });
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      {
        username,
        email,
        firstName,
        lastName,
        phone,
        image,
      },
      { new: true }
    );

    if (!updatedUser)
      return res.status(404).json({
        message: "User not found",
        data: null,
        error: "User not found",
      });

    return res.status(200).json({
      message: "Profile updated",
      data: { user: getUserResponseModal(updatedUser) },
      error: null,
    });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ message: "Server error", data: null, error: err.message });
  }
};

const getResetCode = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user)
      return res.status(404).json({
        message: "User not found",
        data: null,
        error: "User not found",
      });

    if (user.resetCodeExpiry && user.resetCodeExpiry > new Date()) {
      return res.status(400).json({
        message: "Reset code already sent",
        data: null,
        error: "Reset code already sent",
      });
    }

    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetCode = resetCode;
    user.resetCodeExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    await user.save();

    return res
      .status(200)
      .json({ message: "Reset code sent", data: { resetCode }, error: null });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ message: "Server error", data: null, error: err.message });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { resetCode, password, confirmPassword } = req.body;

    const user = await User.findOne({ resetCode });
    if (!user)
      return res.status(404).json({
        message: "User not found",
        data: null,
        error: "User not found",
      });

    if (user.resetCodeExpiry && user.resetCodeExpiry < new Date()) {
      return res.status(400).json({
        message: "Reset code expired",
        data: null,
        error: "Reset code expired",
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match",
        data: null,
        error: "Passwords do not match",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    user.password = hashedPassword;
    await user.save();

    return res.status(200).json({
      message: "Password updated successfully",
      data: null,
      error: null,
    });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ message: "Server error", data: null, error: err.message });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    // Check if new password and confirm password match
    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match",
        data: null,
        error: "New password and confirm password do not match",
      });
    }

    // Get user from database
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        message: "User not found",
        data: null,
        error: "User not found",
      });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        message: "Current password is incorrect",
        data: null,
        error: "Current password is incorrect",
      });
    }

    // Hash new password and update
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    return res.status(200).json({
      message: "Password changed successfully",
      data: null,
      error: null,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      message: "Server error",
      data: null,
      error: err.message,
    });
  }
};

const getAccounts = async (req, res) => {
  try {
    const accounts = await GoogleAccount.find({ userId: req.user.id });
    return res.status(200).json({
      message: "Accounts fetched successfully",
      data: accounts,
      error: null,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      message: "Server error",
      data: null,
      error: err.message,
    });
  }
};

module.exports = {
  registerUser,
  loginUser,
  checkToken,
  updateUserProfile,
  getResetCode,
  resetPassword,
  changePassword,
  getAccounts,
};
