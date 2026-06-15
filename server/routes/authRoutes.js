const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const { registerUser, loginUser, getProfile, updateProfile, forgotPassword, resetPassword } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, 
  max: 5, 
  message: { message: 'Too many login attempts from this IP, please try again after 10 minutes' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/signup', registerUser);
router.post('/login', loginLimiter, loginUser);
router.get('/profile', protect, getProfile);

router.put('/profile', protect, upload.single('profileImage'), updateProfile);
router.post('/forgot-password', forgotPassword);
router.put('/reset-password', resetPassword);

module.exports = router;
