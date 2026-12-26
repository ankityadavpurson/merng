const { UserInputError } = require("../../utils/errors");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const User = require("../../models/User");
const {
  validateRegisterInput,
  validateLoginInput,
} = require("../../utils/validators");
const { sendVerificationEmail } = require("../../utils/mailer");

const JWT_SECRET = process.env.JWT_SECRET;
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

// The raw token only goes in the email; the database stores its hash
const createVerification = () => {
  const token = crypto.randomBytes(32).toString("hex");
  return {
    token,
    fields: {
      verificationTokenHash: hashToken(token),
      verificationTokenExpires: new Date(Date.now() + VERIFICATION_TTL_MS),
      verificationSentAt: new Date(),
    },
  };
};

const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, username: user.username },
    JWT_SECRET,
    {
      expiresIn: "1h",
    }
  );
};

module.exports = {
  Mutation: {
    async login(_, { username, password }) {
      const { valid, errors } = validateLoginInput(username, password);
      if (!valid) {
        throw new UserInputError("Input errors", { errors });
      }

      const user = await User.findOne({ username });
      if (!user) {
        errors.general = "User not found";
        throw new UserInputError("User not found", { errors });
      }

      const passwordMatch = await bcrypt.compare(password, user.password);
      if (!passwordMatch) {
        errors.general = "Wrong crendetials";
        throw new UserInputError("Wrong crendetials", { errors });
      }

      if (user.emailVerified === false) {
        errors.general = "Please verify your email before logging in";
        throw new UserInputError("Email not verified", {
          errors,
          emailNotVerified: true,
        });
      }

      const token = generateToken(user);

      return {
        ...user._doc,
        id: user._id,
        token,
      };
    },

    async register(
      _,
      { registerInput: { username, password, confirmPassword, email } }
    ) {
      const { valid, errors } = validateRegisterInput(
        username,
        email,
        password,
        confirmPassword
      );

      if (!valid) {
        throw new UserInputError("Input errors", { errors });
      }

      const user = await User.findOne({ username });

      if (user) {
        throw new UserInputError("Uaername is taken", {
          errors: {
            username: "This username is taken",
          },
        });
      }

      password = await bcrypt.hash(password, 12);

      const { token, fields } = createVerification();

      const newUser = new User({
        email,
        username,
        password,
        createdAt: new Date().toISOString(),
        emailVerified: false,
        ...fields,
      });

      await newUser.save();

      const emailSent = await sendVerificationEmail(email, token);

      return { username, email, emailSent };
    },

    async verifyEmail(_, { token }) {
      const user = await User.findOneAndUpdate(
        {
          verificationTokenHash: hashToken(token),
          verificationTokenExpires: { $gt: new Date() },
        },
        {
          $set: { emailVerified: true },
          $unset: {
            verificationTokenHash: "",
            verificationTokenExpires: "",
            verificationSentAt: "",
          },
        }
      );

      if (!user) {
        const general = "This verification link is invalid or has expired.";
        throw new UserInputError(general, { errors: { general } });
      }

      return true;
    },

    async resendVerificationEmail(_, { username }) {
      const { token, fields } = createVerification();

      // Checking the cooldown in the update stops parallel requests bypassing it
      const user = await User.findOneAndUpdate(
        {
          username,
          emailVerified: false,
          verificationSentAt: {
            $not: { $gt: new Date(Date.now() - RESEND_COOLDOWN_MS) },
          },
        },
        { $set: fields }
      );

      if (!user) {
        const general =
          "Please wait a minute before requesting another email. If you have already verified, log in.";
        throw new UserInputError(general, { errors: { general } });
      }

      const emailSent = await sendVerificationEmail(user.email, token);
      if (!emailSent) {
        const general = "We couldn't send the email. Please try again later.";
        throw new UserInputError(general, { errors: { general } });
      }

      return true;
    },
  },
};
