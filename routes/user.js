const express = require("express");
const router = express.Router();
const {
  registerUser,
  loginUser,
  checkToken,
  updateUserProfile,
  getResetCode,
  resetPassword,
  changePassword,
  getAccounts,
} = require("../controller/user.controller");
const { authorize } = require("../middlewares/authorization");

const passport = require("passport");
const CONFIG = require("../config");

router.post("/register", registerUser);
router.post("/login", loginUser);

router.post("/reset-code", getResetCode);
router.post("/reset-password", resetPassword);

router.put("/profile", authorize, updateUserProfile);
router.get("/me", authorize, checkToken);
router.post("/change-password", authorize, changePassword);

router.get("/google", (req, res, next) => {
  const userId = req.query.userId;
  // return error
  if (!userId || userId === "") {
    return res.status(400).json({
      data: false,
      message: "User ID is required",
      error: "Missing userId",
    });
  }
  passport.authenticate("google", {
    scope: [
      "email",
      "profile",
      "https://www.googleapis.com/auth/youtube",
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/youtubepartner",
      "https://www.googleapis.com/auth/yt-analytics-monetary.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
      "https://www.googleapis.com/auth/youtube.channel-memberships.creator",
      "https://www.googleapis.com/auth/youtube.force-ssl",
      "https://www.googleapis.com/auth/youtube.upload",
      "https://www.googleapis.com/auth/youtubepartner-channel-audit",
      "https://www.googleapis.com/auth/adwords",
      "https://www.googleapis.com/auth/admob.readonly",
      "https://www.googleapis.com/auth/admob.report",
    ],
    accessType: "offline", // Request a refresh token
    prompt: "consent",
    state: userId, // Pass userId in the state parameter
  })(req, res, next);
});

router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: `${CONFIG.APP_URL}`,
  }),
  (req, res) => {
    const googleAccount = req.user;
    console.log(googleAccount);
    if (googleAccount) {
      return res.redirect(`${CONFIG.APP_URL}`);
    } else {
      return res.redirect(`${CONFIG.APP_URL}`);
    }
  }
);

router.get("/accounts", authorize, getAccounts);

module.exports = router;
