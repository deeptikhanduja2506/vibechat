const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '30d' });
};

const registerUser = async (req, res) => {
  const { fullName, username, email, password } = req.body;
  try {
    const profileImage = `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}&background=random`;
    const user = await User.create({ fullName, username, email, password, profileImage });
    
    if (user) {
      res.status(201).json({
        _id: user._id, fullName: user.fullName, username: user.username,
        email: user.email, profileImage: user.profileImage, token: generateToken(user._id)
      });
    }
  } catch (error) { 
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Email or username already registered' });
    }
    res.status(500).json({ message: error.message }); 
  }
};

const loginUser = async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (user && (await user.matchPassword(password))) {
      res.json({
        _id: user._id, fullName: user.fullName, username: user.username,
        email: user.email, profileImage: user.profileImage, token: generateToken(user._id)
      });
    } else { res.status(401).json({ message: 'Invalid email or password' }); }
  } catch (error) { res.status(500).json({ message: error.message }); }
};

const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (user) res.json(user); else res.status(404).json({ message: 'User not found' });
  } catch (error) { res.status(500).json({ message: error.message }); }
};

const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.username = req.body.username || user.username;
    if (req.file) {
      user.profileImage = `/uploads/${req.file.filename}`;
    }

    const updatedUser = await user.save();
    res.json({
      _id: updatedUser._id, fullName: updatedUser.fullName, username: updatedUser.username,
      email: updatedUser.email, profileImage: updatedUser.profileImage, token: generateToken(updatedUser._id)
    });
  } catch (error) { res.status(500).json({ message: error.message }); }
};

const forgotPassword = async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) return res.status(404).json({ message: 'There is no user with that email' });

  const resetToken = crypto.randomBytes(20).toString('hex');
  user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
  user.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
  await user.save({ validateBeforeSave: false });

  const emailUser = process.env.EMAIL_USER || process.env.SMTP_EMAIL;
  const emailPass = process.env.EMAIL_PASS || process.env.SMTP_PASSWORD;

  if (!emailUser || !emailPass) {
    console.log(`\nEmail credentials missing. Mocking email delivery.\nReset Token: ${resetToken}\n`);
    return res.status(200).json({ success: true, message: 'Reset code successfully sent to your email.' });
  }

  const transporter = nodemailer.createTransport({ 
    host: 'smtp.gmail.com', 
    port: 465, 
    secure: true, 
    auth: { 
      user: process.env.EMAIL_USER ? process.env.EMAIL_USER.trim() : '', 
      pass: process.env.EMAIL_PASS ? process.env.EMAIL_PASS.trim() : '' 
    } 
  });

  try {
    const message = {
      from: `${process.env.FROM_NAME || 'VibeChat Admin'} <${process.env.FROM_EMAIL || 'noreply@vibechat.com'}>`,
      to: user.email,
      subject: 'Password Reset Request',
      text: `You requested a password reset. Please copy this reset token and enter it in the application:\n\n${resetToken}`,
    };

    await transporter.sendMail(message);

    res.status(200).json({ success: true, message: 'Reset code successfully sent to your email.' });
  } catch (error) {
    console.error("--- SMTP EMAIL ERROR ---");
    console.error(error);
    console.error("------------------------");
    
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save({ validateBeforeSave: false });
    return res.status(500).json({ message: 'Email could not be sent' });
  }
};

const resetPassword = async (req, res) => {
  const resetPasswordToken = crypto.createHash('sha256').update(req.body.token).digest('hex');
  const user = await User.findOne({ resetPasswordToken, resetPasswordExpire: { $gt: Date.now() } });

  if (!user) return res.status(400).json({ message: 'Invalid or expired token' });

  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();

  res.status(200).json({ success: true, message: 'Password reset successful. You can now log in.' });
};

module.exports = { registerUser, loginUser, getProfile, updateProfile, forgotPassword, resetPassword };
