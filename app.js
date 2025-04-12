// app.js
const express = require("express");
const mongoose = require("mongoose");
const session = require("express-session");
const passport = require("passport");
const bodyParser = require("body-parser");
const cookieParser = require("cookie-parser");
const morgan = require("morgan");
const CONFIG = require("./config");
const passportConfig = require('./config/passport');
const cors = require('cors');

const userRouter = require("./routes/user");
const billingRouter = require("./routes/billing");
const googleAdsRouter = require("./routes/google-ads");
const authRoutes = require('./routes/auth'); // adjust path if needed
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const { handleStripeWebhook } = require('./controller/webhook.controller');

const app = express(); // Create the Express app first

// MongoDB Connection Loop
let mongoConnected = false;

(async () => {
  while (true) {
    console.log("Connecting to MongoDB");
    mongoose.connect(CONFIG.MONGO_URI)
      .then(() => {
        console.log("Connected to MongoDB");
        mongoConnected = true;
      })
      .catch((err) => {
        console.log("MongoDB connection error:", err);
      });

    await sleep(3000);
    if (mongoConnected) {
      break;
    }
  }
})();

app.post('/api/billing/webhook', express.raw({ type: 'application/json' }), handleStripeWebhook);

// Middleware Setup
app.use(morgan("dev"));
app.use(bodyParser.json({
  limit: '50mb'
}));
app.use(bodyParser.urlencoded({ extended: false, limit: '50mb' }));
app.use(cookieParser());

app.use(session({
  secret: "REDACTED",
  resave: false,
  saveUninitialized: false,
  // store: new MongoStore({ mongooseConnection: mongoose.connection }),
}));

app.use(passport.initialize());
app.use(passport.session());

app.use(
  cors({
    credentials: true,
  })
);

app.use("/api/auth", userRouter);
app.use("/api/billing", billingRouter);
app.use('/auth', authRoutes);
app.use("/api/google/ads", googleAdsRouter);
// Basic route
app.get("/", (req, res) => {
  res.send("Hello World");
});

module.exports = app;
