const { model, Schema } = require("mongoose");

const userSchema = new Schema({
  username: String,
  password: String,
  email: String,
  createdAt: String,
  // Only `false` blocks login: accounts older than this feature have no value
  emailVerified: Boolean,
  verificationTokenHash: String,
  verificationTokenExpires: Date,
  verificationSentAt: Date,
});

module.exports = model("User", userSchema);
