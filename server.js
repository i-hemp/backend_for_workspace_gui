const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const nodemailer = require("nodemailer");
const { v4: uuidv4 } = require("uuid");
const mongoose = require("mongoose");
const User = require("./models/User");
require("dotenv").config();

const app = express();
app.use(express.json());

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

// =====================
// CONNECT TO MONGODB
// =====================
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB Connected");
  })
  .catch((err) => console.log(err));

// Session config
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24,
    },
  })
);
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ========== EMAIL SENDER SETUP ==========

// SEND VERIFICATION EMAIL
async function sendVerificationEmail(email, token) {
  const link = `${process.env.RENDER_URL}/verify/${token}`;

  await transporter.sendMail({
    from: "Workspace_gui <no-reply@workspace_gui.com>",
    to: email,
    subject: "Verify your email",
    html: `
      <h2>Email Verification</h2>
      <p>Click the link to verify:</p>
      <a href="${link}">${link}</a>
    `,
  });
}

app.get("/", (req, res) => {
  res.send("Welcome to the workspace app backend!");
});
// ========================
// REGISTER
// ========================
app.post("/register", async (req, res) => {
  const { email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) return res.status(400).json({ message: "User already exists" });

  const hashed = await bcrypt.hash(password, 10);
  const token = uuidv4();

  const user = new User({
    email,
    password: hashed,
    token,
  });

  await user.save();

  // send email
  await sendVerificationEmail(email, token);

  res.json({ message: "Registered! Check your email to verify." });
});

// ========================
// VERIFY EMAIL
// ========================
app.get("/verify/:token", async (req, res) => {
  const { token } = req.params;

  const user = await User.findOne({ token });

  if (!user) return res.status(400).send("Invalid or expired token.");

  user.verified = true;
  user.token = null;
  await user.save();

  res.send("Email verified! You can now login.");
});

app.get("/users", async (req, res) => {
  try {
    const users = await User.find({}, "-password -token"); // Exclude sensitive fields
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});
// ========================
// LOGIN
// ========================
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });

  if (!user) return res.status(400).json({ message: "User not found" });
  if (!user.verified)
    return res.status(403).json({ message: "Email not verified" });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(400).json({ message: "Invalid password" });

  req.session.user = { email: user.email };

  res.json({ message: "Logged in", email: user.email });
});

// ========================
// CHECK SESSION
// ========================
app.get("/me", (req, res) => {
  if (!req.session.user) return res.json({ loggedIn: false });

  res.json({ loggedIn: true, user: req.session.user });
});

// ========================
// LOGOUT
// ========================
app.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ message: "Logged out" });
  });
});

// ========================
// START SERVER
// ========================
app.listen(3000, () =>
  console.log(`Server running on ${process.env.RENDER_URL}`)
);
