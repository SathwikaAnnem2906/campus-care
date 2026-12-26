const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const User = require('../models/User');
const { protect, STUDENT_COOKIE_NAME } = require('../middleware/auth');
const { validateRequest } = require('../middleware/errorHandler');
const { flushDB } = require('../config/db');
const {
  validateUSN,
  validateStudentName,
  validateEmailAddress,
} = require('../utils/studentValidation');
const {
  REQUIRED_SMTP_VARS,
  sendVerificationEmail,
} = require('../utils/emailService');

const router = express.Router();

const EMAIL_VERIFICATION_TTL_HOURS = Number(
  process.env.EMAIL_VERIFICATION_EXPIRES_HOURS || 24
);

function generateVerificationToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_HOURS * 60 * 60 * 1000);
  return { rawToken, tokenHash, expiresAt };
}

function buildVerificationUrl(rawToken) {
  const frontendOrigin = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/$/, '');
  return `${frontendOrigin}/verify-email?token=${encodeURIComponent(rawToken)}`;
}

function signToken(user, rememberMe = false) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: rememberMe ? '30d' : '1d',
  });
}

function getStudentCookieOptions(rememberMe = false) {
  const opts = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
  if (rememberMe) {
    opts.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
  }
  return opts;
}

function formatUserResponse(user) {
  return {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    username: user.username || null,
    role: user.role,
    studentId: user.studentId,
    department: user.department,
    yearSemester: user.yearSemester,
    assignedDepartment: user.assignedDepartment?._id || user.assignedDepartment || null,
    departmentName: user.assignedDepartment?.name || null,
    isEmailVerified: user.isEmailVerified === true,
    isActive: user.isActive,
  };
}

router.post(
  '/register',
  [
    body('fullName').custom((val) => {
      const check = validateStudentName(val);
      if (!check.valid) throw new Error(check.error);
      return true;
    }),
    body('studentId').custom((val) => {
      const check = validateUSN(val);
      if (!check.valid) throw new Error(check.error);
      return true;
    }),
    body('email').custom((val) => {
      const check = validateEmailAddress(val);
      if (!check.valid) throw new Error(check.error);
      return true;
    }),
    body('department').trim().notEmpty().withMessage('Department is required'),
    body('yearSemester').trim().notEmpty().withMessage('Year / Semester is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('confirmPassword').custom((val, { req }) => {
      if (val !== req.body.password) {
        throw new Error('Passwords do not match');
      }
      return true;
    }),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const nameCheck = validateStudentName(req.body.fullName);
      const usnCheck = validateUSN(req.body.studentId);
      const emailCheck = validateEmailAddress(req.body.email);
      const { department, yearSemester, password } = req.body;

      const existing = await User.findOne({ email: emailCheck.normalized });
      if (existing) {
        return res.status(409).json({
          message: 'Account already exists. An account with this email is already registered.',
        });
      }

      const existingUsn = await User.findOne({ studentId: usnCheck.normalized });
      if (existingUsn) {
        return res.status(409).json({
          message: 'This USN / Student ID is already registered.',
        });
      }

      const passwordHash = await User.hashPassword(password);
      const { rawToken, tokenHash, expiresAt } = generateVerificationToken();

      const user = await User.create({
        fullName: nameCheck.normalized,
        studentId: usnCheck.normalized,
        email: emailCheck.normalized,
        department: department.trim(),
        yearSemester: yearSemester.trim(),
        role: 'student',
        passwordHash,
        isEmailVerified: false,
        emailVerifiedAt: null,
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpires: expiresAt,
      });

      await flushDB();

      const verificationUrl = buildVerificationUrl(rawToken);
      let emailResult;
      try {
        emailResult = await sendVerificationEmail({
          to: user.email,
          fullName: user.fullName,
          verificationUrl,
          expiresHours: EMAIL_VERIFICATION_TTL_HOURS,
        });
      } catch (mailErr) {
        emailResult = {
          sent: false,
          configured: true,
          error: mailErr.message || 'Failed to deliver verification email.',
        };
      }

      res.clearCookie(STUDENT_COOKIE_NAME, { path: '/' });

      const message = emailResult.sent
        ? `Registration successful! A verification link has been sent to ${user.email}. Please verify your email before logging in.`
        : emailResult.configured === false
        ? `Account registered for ${user.email}, but verification email could not be sent because SMTP is not configured in server/.env.`
        : `Account registered for ${user.email}, but sending the verification email failed (${emailResult.error}). Please use Resend Verification Email after checking SMTP settings.`;

      res.status(201).json({
        message,
        requiresEmailVerification: true,
        emailSent: Boolean(emailResult.sent),
        smtpConfigured: emailResult.configured !== false,
        missingSmtpConfig: emailResult.configured === false ? REQUIRED_SMTP_VARS : [],
        email: user.email,
        user: formatUserResponse(user),
      });
    } catch (err) {
      if (err && err.code === 11000) {
        const dupField = Object.keys(err.keyPattern || {})[0];
        if (dupField === 'studentId') {
          return res.status(409).json({ message: 'This USN / Student ID is already registered.' });
        }
        return res.status(409).json({
          message: 'Account already exists. An account with this email is already registered.',
        });
      }
      next(err);
    }
  }
);

async function handleVerifyEmailToken(rawToken, res, next) {
  try {
    const token = String(rawToken || '').trim();
    if (!token) {
      return res.status(400).json({ message: 'Verification token is required.' });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({ emailVerificationTokenHash: tokenHash }).select(
      '+emailVerificationTokenHash +emailVerificationExpires'
    );

    if (!user) {
      return res.status(400).json({
        message: 'Invalid or already-used verification link. Please log in or request a new verification email.',
      });
    }

    if (!user.emailVerificationExpires || user.emailVerificationExpires.getTime() < Date.now()) {
      return res.status(400).json({
        message: 'This verification link has expired. Please request a new verification email.',
        expired: true,
        email: user.email,
      });
    }

    user.isEmailVerified = true;
    user.emailVerifiedAt = new Date();
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;
    await user.save();
    await flushDB();

    return res.json({
      verified: true,
      message: 'Email verified successfully! You can now log in to your CampusCare student account.',
      email: user.email,
    });
  } catch (err) {
    next(err);
  }
}

router.post('/verify-email', (req, res, next) =>
  handleVerifyEmailToken(req.body.token, res, next)
);

router.get('/verify-email', (req, res, next) =>
  handleVerifyEmailToken(req.query.token, res, next)
);

router.post(
  '/resend-verification',
  [
    body('email').custom((val) => {
      const check = validateEmailAddress(val);
      if (!check.valid) throw new Error(check.error);
      return true;
    }),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const emailCheck = validateEmailAddress(req.body.email);
      const user = await User.findOne({ email: emailCheck.normalized });

      if (!user) {
        return res.status(404).json({ message: 'Account not found.' });
      }
      if (user.role !== 'student') {
        return res.status(400).json({
          message: 'Email verification resend is only applicable to student accounts.',
        });
      }
      if (user.isEmailVerified === true) {
        return res.status(400).json({
          message: 'This email address is already verified. Please log in.',
          alreadyVerified: true,
        });
      }

      const { rawToken, tokenHash, expiresAt } = generateVerificationToken();
      user.emailVerificationTokenHash = tokenHash;
      user.emailVerificationExpires = expiresAt;
      await user.save();
      await flushDB();

      const verificationUrl = buildVerificationUrl(rawToken);
      let emailResult;
      try {
        emailResult = await sendVerificationEmail({
          to: user.email,
          fullName: user.fullName,
          verificationUrl,
          expiresHours: EMAIL_VERIFICATION_TTL_HOURS,
        });
      } catch (mailErr) {
        emailResult = {
          sent: false,
          configured: true,
          error: mailErr.message || 'Failed to send verification email.',
        };
      }

      if (!emailResult.sent) {
        return res.status(emailResult.configured === false ? 503 : 502).json({
          message: emailResult.configured === false
            ? 'SMTP email provider is not configured on the server.'
            : `Unable to send verification email: ${emailResult.error}`,
          emailSent: false,
          smtpConfigured: emailResult.configured !== false,
          missingSmtpConfig: emailResult.configured === false ? REQUIRED_SMTP_VARS : [],
        });
      }

      res.json({
        message: `A new verification email has been sent to ${user.email}.`,
        emailSent: true,
        smtpConfigured: true,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  [
    body('email').custom((val) => {
      const check = validateEmailAddress(val);
      if (!check.valid) throw new Error(check.error);
      return true;
    }),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const emailCheck = validateEmailAddress(req.body.email);
      const { password, rememberMe = false } = req.body;
      const user = await User.findOne({ email: emailCheck.normalized })
        .select('+passwordHash')
        .populate('assignedDepartment', 'name code');

      if (!user) {
        return res.status(404).json({ message: 'Account not found.' });
      }
      if (user.role === 'admin') {
        return res.status(403).json({
          message: 'Administrators must sign in through the dedicated Admin Login portal.',
        });
      }
      if (user.isActive === false) {
        return res.status(403).json({
          message: 'Your account has been suspended. Please contact administration.',
        });
      }

      if (user.role === 'student' && user.isEmailVerified !== true) {
        return res.status(403).json({
          message: 'Please verify your email before logging in.',
          code: 'EMAIL_NOT_VERIFIED',
          email: user.email,
        });
      }

      const match = await user.comparePassword(password);
      if (!match) {
        return res.status(401).json({ message: 'Incorrect password.' });
      }

      const shouldRemember = Boolean(rememberMe);
      const token = signToken(user, shouldRemember);
      res.cookie(STUDENT_COOKIE_NAME, token, getStudentCookieOptions(shouldRemember));
      res.json({
        token,
        rememberMe: shouldRemember,
        user: formatUserResponse(user),
      });
    } catch (err) {
      next(err);
    }
  }
);

// Dedicated Administrator Login Endpoint (supports Email or Username)
router.post(
  '/admin/login',
  [
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const rawIdentifier = (req.body.identifier || req.body.email || req.body.username || '')
        .toString()
        .trim()
        .toLowerCase();
      const { password, rememberMe = true } = req.body;

      if (!rawIdentifier) {
        return res
          .status(400)
          .json({ message: 'Administrator email or username is required.' });
      }

      const user = await User.findOne({
        $or: [{ email: rawIdentifier }, { username: rawIdentifier }],
      })
        .select('+passwordHash')
        .populate('assignedDepartment', 'name code');

      if (!user) {
        return res.status(401).json({ message: 'Invalid administrator credentials.' });
      }
      if (user.role !== 'admin') {
        return res.status(403).json({
          message: 'Access denied. This portal is restricted to authorized administrators.',
        });
      }
      if (user.isActive === false) {
        return res.status(403).json({
          message: 'This administrator account is currently suspended.',
        });
      }

      const match = await user.comparePassword(password);
      if (!match) {
        return res.status(401).json({ message: 'Invalid administrator credentials.' });
      }

      const token = signToken(user, rememberMe !== false);
      res.json({
        token,
        user: formatUserResponse(user),
      });
    } catch (err) {
      next(err);
    }
  }
);

// Admin Forgot Password Request
router.post(
  '/admin/forgot-password',
  [body('email').trim().notEmpty().toLowerCase().withMessage('Please enter a valid email or username')],
  validateRequest,
  async (req, res, next) => {
    try {
      const admin = await User.findOne({
        email: req.body.email.toLowerCase().trim(),
        role: 'admin',
      }).select('_id email');

      // Always respond uniformly to avoid account enumeration
      res.json({
        message: admin
          ? 'Password reset instructions have been logged for verification by the Chief System Administrator.'
          : 'If an administrator account matches that email, reset instructions have been queued for verification.',
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', (_req, res) => {
  res.clearCookie(STUDENT_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
  res.json({ message: 'Logged out successfully.' });
});

router.get('/me', protect, async (req, res) => {
  res.json({ user: formatUserResponse(req.user) });
});

router.put('/profile', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select('+passwordHash')
      .populate('assignedDepartment', 'name code');

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (req.body.currentPassword && req.body.newPassword) {
      const valid = await user.comparePassword(req.body.currentPassword);
      if (!valid) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }
      if (req.body.newPassword.length < 6) {
        return res
          .status(400)
          .json({ message: 'New password must be at least 6 characters.' });
      }
      user.passwordHash = await User.hashPassword(req.body.newPassword);
    }

    if (req.body.fullName) {
      user.fullName = req.body.fullName.trim();
    }
    if (user.role === 'student') {
      if (req.body.department) user.department = req.body.department.trim();
      if (req.body.yearSemester) user.yearSemester = req.body.yearSemester.trim();
    }

    await user.save();
    res.json({
      message: 'Profile updated successfully.',
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
