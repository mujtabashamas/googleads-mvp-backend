const CONFIG = require("./index");
const passport = require("passport");
const passportJwt = require("../services/passport");
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const googleAccountModel = require('../models/googleAccount.model');
const userModel = require('../models/user.model');

passport.serializeUser(function (user, done) {
  done(null, user);
});

passport.deserializeUser(function (obj, done) {
  done(null, obj);
});

passport.use("jwt", passportJwt.jwt);

// passport.use(new GoogleStrategy({
//   clientID: CONFIG.GOOGLE_CLIENT_ID,
//   clientSecret: CONFIG.GOOGLE_CLIENT_SECRET,
//   callbackURL: CONFIG.GOOGLE_CALLBACK_URL,
//   passReqToCallback: true
// }, async (req, accessToken, refreshToken, googleProfile, done) => {
//   try {
//     const userId = req.query.state;
//     if (!accessToken || !googleProfile || !userId) {
//       return done(null, false);
//     }

//     console.log(userId);
//     console.log(accessToken);
//     console.log(refreshToken);

//     const user = await userModel.findById(userId);
//     if (!user) {
//       return done(null, false);
//     }

//     let googleAccount = await googleAccountModel.findOne({
//       googleId: googleProfile.id
//     });

//     if (googleAccount) {
//       googleAccount.accessToken = accessToken;
//       googleAccount.refreshToken = refreshToken;
//       await googleAccount.save();
//     } else {
//       googleAccount = await googleAccountModel.create({
//         googleId: googleProfile.id,
//         email: googleProfile._json.email,
//         profile: googleProfile,
//         accessToken: accessToken,
//         refreshToken: refreshToken,
//         userId: user._id
//       });

//       user.googleAccountIds.push(googleAccount._id);
//       await user.save();
//     }

//     return done(null, googleAccount);
//   } catch (error) {
//     console.log(error);
//     done(error, false);
//   }
// }
// ));