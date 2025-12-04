const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  verified: { type: Boolean, default: false },
  token: { type: String, default: null },
}, { timestamps: true });

module.exports = mongoose.model("User", UserSchema);
