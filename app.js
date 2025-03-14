const express = require("express");
const passport = require("passport");
const mongoose = require("mongoose");
const logger = require("morgan");
const cookieParser = require("cookie-parser");
const bodyParser = require("body-parser");
const CONFIG = require("./config");
const cors = require("cors");
const session = require("express-session");
const path = require("path");
require('./config/passport');
const MongoStore = require('connect-mongo');
const rateLimit = require('express-rate-limit');

const authRoute = require("./routes/auth");
const accountRoute = require("./routes/account");

const promMid = require('express-prometheus-middleware');

const { handleStripeWebhook } = require('./controller/webhook.controller');

const app = express();

mongoose.set('strictQuery', true);
mongoose
  .connect(CONFIG.MONGO_URI)
  .then(
    () => {
      console.log("Mongo Connected");
    },
    (err) => {
      /** handle initial connection error */
      console.log(err);
      process.exit(1);
    }
  );

app.post('/api/billing/webhook', express.raw({ type: 'application/json' }), handleStripeWebhook);

// // Define a single rate limiter
// const apiLimiter = rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 300, // Limit each IP to 100 requests per windowMs
//   message: 'Too many requests from this IP, please try again after 15 minutes.',
//   standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
//   legacyHeaders: false, // Disable the `X-RateLimit-*` headers
// });
// app.use(apiLimiter);

// support parsing of application/json type post data
app.use(bodyParser.json({ limit: "20mb" }));

//support parsing of application/x-www-form-urlencoded post data
app.use(
  bodyParser.urlencoded({
    limit: "20mb",
    extended: true,
  })
);
app.use(express.json({ limit: '20mb' }));

app.use(cookieParser());
app.use(logger("dev"));
app.use(
  session({
    secret: CONFIG.JWT_SECRET,
    resave: true,
    saveUninitialized: true,
    store: MongoStore.create({
      mongoUrl: CONFIG.MONGO_URI,
      collectionName: 'sessions',
    }),
  })
);

app.use(passport.initialize());
app.use(passport.session());

app.use(
  cors({
    origin: [
      "https://example.com",
      "https://example.com",
      "https://example.com",
      "https://example.com",
      "http://localhost:3001",
      "http://localhost:3000"
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: ['Set-Cookie'],
    maxAge: 86400 // 24 hours in seconds
  })
);

app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

app.use(
  promMid({
    metricsPath: '/api/metrics',
    collectDefaultMetrics: true,
  })
);

// Routes
app.use('/api/auth', authRoute);
app.use('/api/accounts', accountRoute);

module.exports = app;