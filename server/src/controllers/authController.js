const crypto = require('crypto');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const OTP = require('../models/OTP');
const { asyncHandler } = require('../middlewares');
const ApiError = require('../utils/ApiError');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { validationResult } = require('express-validator');
const sendEmail = require('../services/emailService');

const { validateBaseUrl } = require('../ai/provider/NineRouterProvider');

const ACCESS_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

const serializeAuthUser = (user) => ({
  _id: user._id,
  username: user.username,
  email: user.email,
  role: user.role,
  status: user.status,
  googleId: user.googleId || null,
  googleEmail: user.googleEmail || null,
  hasPassword: Boolean(user.password),
  aiConfig: {
    provider: user.aiConfig?.provider || 'default',
    baseUrl: user.aiConfig?.baseUrl || '',
    model: user.aiConfig?.model || '',
    fastModel: user.aiConfig?.fastModel || '',
    hasApiKey: Boolean(user.aiConfig?.apiKey),
  },
});

// Get token from model, create cookie and send response
const sendTokenResponse = async (user, statusCode, res) => {
  const now = Date.now();
  const accessTokenExpiresAt = now + ACCESS_TOKEN_TTL_SECONDS * 1000;
  const refreshTokenExpiresAt = now + REFRESH_TOKEN_TTL_SECONDS * 1000;

  // Create access token (7 days)
  const token = jwt.sign({ id: user._id }, config.jwtSecret, {
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });

  // Create refresh token (30 days)
  const refreshToken = jwt.sign({ id: user._id }, config.jwtRefreshSecret, {
    expiresIn: REFRESH_TOKEN_TTL_SECONDS,
  });

  // Save refresh token to db
  await RefreshToken.create({
    token: refreshToken,
    userId: user._id,
    expiresAt: new Date(refreshTokenExpiresAt),
  });

  res.status(statusCode).json({
    success: true,
    token,
    refreshToken,
    accessTokenExpiresAt,
    refreshTokenExpiresAt,
    user: serializeAuthUser(user),
  });
};

// @desc    Send OTP to email
// @route   POST /api/auth/send-otp
// @access  Public
exports.sendOtp = asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return next(new ApiError(errors.array()[0].msg, 400));
  }

  const { email } = req.body;
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return next(new ApiError('Email already exists', 400));
  }

  const otp = crypto.randomInt(100000, 1000000).toString(); // 6 digits

  // Delete any existing OTP for this email
  await OTP.deleteMany({ email });

  await OTP.create({
    email,
    otp
  });

  const message = `Mã OTP xác thực của bạn là: ${otp}. Mã này sẽ hết hạn sau 5 phút.`;

  try {
    await sendEmail({
      email,
      subject: 'Mã OTP xác thực đăng ký',
      message
    });

    res.status(200).json({ success: true, message: 'Mã OTP đã được gửi về email của bạn' });
  } catch (err) {
    console.log(err);
    return next(new ApiError('Không thể gửi email OTP', 500));
  }
});

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
exports.register = asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return next(new ApiError(errors.array()[0].msg, 400));
  }

  const { username, email, password, otp } = req.body;

  // Verify OTP
  const otpRecord = await OTP.findOne({ email, otp });
  if (!otpRecord) {
    return next(new ApiError('Mã OTP không hợp lệ hoặc đã hết hạn', 400));
  }

  // Check if user already exists
  const existingUser = await User.findOne({ $or: [{ email }, { username }] });
  
  if (existingUser) {
    return next(new ApiError('Email or username already exists', 400));
  }

  // Create user
  const user = await User.create({
    username,
    email,
    password,
  });

  // Delete OTP after successful registration
  await OTP.deleteMany({ email });

  // Create default folders
  const Folder = require('../models/Folder');
  const defaultFolders = [
    { name: 'Công việc', color: '#ef4444', userId: user._id, order: 0 },
    { name: 'Game', color: '#8b5cf6', userId: user._id, order: 1 },
    { name: 'Cá nhân', color: '#10b981', userId: user._id, order: 2 },
    { name: 'Tài chính', color: '#f59e0b', userId: user._id, order: 3 },
    { name: 'Học tập', color: '#3b82f6', userId: user._id, order: 4 }
  ];
  await Folder.insertMany(defaultFolders);

  await sendTokenResponse(user, 201, res);
});

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return next(new ApiError(errors.array()[0].msg, 400));
  }

  const { email, password } = req.body;

  // Check for user
  const user = await User.findOne({ email }).select('+password');

  if (!user || !user.password) {
    return next(new ApiError('Invalid credentials', 401));
  }

  // Check if password matches
  const isMatch = await user.matchPassword(password);

  if (!isMatch) {
    return next(new ApiError('Invalid credentials', 401));
  }

  if (user.status === 'BLOCKED') {
    return next(new ApiError('Your account has been blocked', 403));
  }

  await sendTokenResponse(user, 200, res);
});

// @desc    Refresh Token
// @route   POST /api/auth/refresh-token
// @access  Public
exports.refreshToken = asyncHandler(async (req, res, next) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return next(new ApiError('Refresh token is required', 400));
  }

  // Find token in db
  const tokenDoc = await RefreshToken.findOne({ token: refreshToken });
  if (!tokenDoc) {
    return next(new ApiError('Invalid refresh token', 401));
  }

  // Verify token
  try {
    const decoded = jwt.verify(refreshToken, config.jwtRefreshSecret);
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new ApiError('User no longer exists', 401));
    }

    if (user.status === 'BLOCKED') {
      return next(new ApiError('Your account has been blocked', 403));
    }

    if (!tokenDoc.expiresAt || tokenDoc.expiresAt <= new Date()) {
      await RefreshToken.deleteOne({ _id: tokenDoc._id });
      return next(new ApiError('Refresh token expired', 401));
    }

    const now = Date.now();
    const accessTokenExpiresAt = now + ACCESS_TOKEN_TTL_SECONDS * 1000;
    const refreshTokenExpiresAt = now + REFRESH_TOKEN_TTL_SECONDS * 1000;

    // Generate new access token & extend 30-day refresh token session
    const token = jwt.sign({ id: user._id }, config.jwtSecret, {
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    });
    const nextRefreshToken = jwt.sign(
      { id: user._id },
      config.jwtRefreshSecret,
      { expiresIn: REFRESH_TOKEN_TTL_SECONDS }
    );

    tokenDoc.token = nextRefreshToken;
    tokenDoc.expiresAt = new Date(refreshTokenExpiresAt);
    tokenDoc.createdAt = new Date(now);
    await tokenDoc.save();

    res.status(200).json({
      success: true,
      token,
      refreshToken: nextRefreshToken,
      accessTokenExpiresAt,
      refreshTokenExpiresAt,
    });
  } catch (err) {
    await RefreshToken.deleteOne({ token: refreshToken });
    return next(new ApiError('Refresh token expired', 401));
  }
});

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
exports.logout = asyncHandler(async (req, res, next) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    await RefreshToken.deleteOne({ token: refreshToken });
  }
  res.status(200).json({ success: true, message: 'Logged out successfully' });
});

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    return next(new ApiError('User not found', 404));
  }

  res.status(200).json({
    success: true,
    data: serializeAuthUser(user),
  });
});

const { OAuth2Client } = require('google-auth-library');
const client = new OAuth2Client(config.google.clientId);

const resolveGoogleProfile = async ({ credential, accessToken }) => {
  if (!credential && !accessToken) {
    throw new ApiError('No Google credential provided', 400);
  }

  if (credential) {
    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken: credential,
        audience: config.google.clientId,
      });
    } catch {
      throw new ApiError('Invalid Google credential', 401);
    }

    const payload = ticket.getPayload();
    const email = payload?.email?.toLowerCase().trim();
    if (!payload?.sub || !email) {
      throw new ApiError('Google account missing required profile info', 400);
    }
    if (payload.email_verified === false) {
      throw new ApiError('Google email is not verified', 401);
    }

    return {
      googleId: payload.sub,
      email,
      name: payload.name || '',
    };
  }

  const tokenInfoRes = await fetch(
    `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
  );
  if (!tokenInfoRes.ok) {
    throw new ApiError('Invalid Google access token', 401);
  }
  const tokenInfo = await tokenInfoRes.json();
  if (
    config.google.clientId &&
    tokenInfo.aud !== config.google.clientId &&
    tokenInfo.azp !== config.google.clientId
  ) {
    throw new ApiError('Google token audience mismatch', 401);
  }

  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!userInfoRes.ok) {
    throw new ApiError('Failed to fetch Google user profile', 401);
  }
  const profile = await userInfoRes.json();
  const email = profile?.email?.toLowerCase().trim();
  const emailVerified = profile?.email_verified ?? tokenInfo?.email_verified;

  if (!profile?.sub || !email) {
    throw new ApiError('Google account missing required profile info', 400);
  }
  if (emailVerified === false || emailVerified === 'false') {
    throw new ApiError('Google email is not verified', 401);
  }

  return {
    googleId: profile.sub,
    email,
    name: profile.name || '',
  };
};

const buildUniqueUsername = async (rawName, email) => {
  const emailPrefix = (email || 'user').split('@')[0] || 'user';
  let base = (rawName || emailPrefix)
    .replace(/\s+/g, ' ')
    .trim();
  if (base.length < 3) {
    base = emailPrefix.replace(/\s+/g, '').trim();
  }
  if (base.length < 3) {
    base = `${base}user`.slice(0, 3);
  }
  base = base.slice(0, 24).trim();

  if (!(await User.exists({ username: base }))) {
    return base;
  }

  for (let i = 0; i < 6; i += 1) {
    const suffix = crypto.randomBytes(2).toString('hex');
    const candidate = `${base.slice(0, 25)}_${suffix}`;
    if (!(await User.exists({ username: candidate }))) {
      return candidate;
    }
  }

  return `user_${crypto.randomBytes(4).toString('hex')}`;
};

// @desc    Login with Google
// @route   POST /api/auth/google
// @access  Public
exports.googleLogin = asyncHandler(async (req, res, next) => {
  const { credential, accessToken } = req.body;
  const profile = await resolveGoogleProfile({ credential, accessToken });

  let user = await User.findOne({
    $or: [{ googleId: profile.googleId }, { email: profile.email }],
  }).select('+password');

  if (user) {
    if (user.status === 'BLOCKED') {
      return next(new ApiError('Your account has been blocked', 403));
    }
    if (user.googleId && user.googleId !== profile.googleId) {
      return next(
        new ApiError('Email này đã được liên kết với một tài khoản Google khác', 409)
      );
    }
    if (!user.googleId || user.googleEmail !== profile.email) {
      user.googleId = profile.googleId;
      user.googleEmail = profile.email;
      await user.save();
    }
  } else {
    const username = await buildUniqueUsername(profile.name, profile.email);
    user = await User.create({
      username,
      email: profile.email,
      googleId: profile.googleId,
      googleEmail: profile.email,
    });

    // Create default folders
    const Folder = require('../models/Folder');
    const defaultFolders = [
      { name: 'Công việc', color: '#ef4444', userId: user._id, order: 0 },
      { name: 'Game', color: '#8b5cf6', userId: user._id, order: 1 },
      { name: 'Cá nhân', color: '#10b981', userId: user._id, order: 2 },
      { name: 'Tài chính', color: '#f59e0b', userId: user._id, order: 3 },
      { name: 'Học tập', color: '#3b82f6', userId: user._id, order: 4 }
    ];
    await Folder.insertMany(defaultFolders);
  }

  await sendTokenResponse(user, 200, res);
});

// @desc    Update user AI config
// @route   PUT /api/auth/me
// @access  Private
exports.updateMe = asyncHandler(async (req, res, next) => {
  const { aiConfig } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    return next(new ApiError('User not found', 404));
  }

  if (aiConfig) {
    let normalizedBaseUrl = user.aiConfig?.baseUrl || '';
    if (aiConfig.baseUrl !== undefined) {
      try {
        normalizedBaseUrl = validateBaseUrl(aiConfig.baseUrl);
      } catch (err) {
        return next(new ApiError(err.message, 400));
      }
    }

    const provider = aiConfig.provider || user.aiConfig?.provider || 'default';
    const sameEndpoint = provider === (user.aiConfig?.provider || 'default') &&
      normalizedBaseUrl === (user.aiConfig?.baseUrl || '');
    const nextApiKey = aiConfig.clearApiKey
      ? ''
      : typeof aiConfig.apiKey === 'string' && aiConfig.apiKey.trim()
        ? aiConfig.apiKey.trim()
        : sameEndpoint ? user.aiConfig?.apiKey || '' : '';

    user.aiConfig = {
      provider,
      baseUrl: normalizedBaseUrl,
      apiKey: nextApiKey,
      model:
        aiConfig.model !== undefined
          ? String(aiConfig.model).trim().slice(0, 120)
          : user.aiConfig?.model || '',
      fastModel:
        aiConfig.fastModel !== undefined
          ? String(aiConfig.fastModel).trim().slice(0, 120)
          : user.aiConfig?.fastModel || '',
    };
    await user.save();
  }

  res.status(200).json({
    success: true,
    data: serializeAuthUser(user),
  });
});
// @desc    Get all users (Admin only)
// @route   GET /api/auth/users
// @access  Private/Admin
exports.getUsers = asyncHandler(async (req, res, next) => {
  if (req.user.role !== 'admin') {
    return next(new ApiError('Not authorized to access this route', 403));
  }
  const users = await User.find({}).select('-password -aiConfig.apiKey');
  res.status(200).json({
    success: true,
    data: users,
  });
});

// @desc    Update user
// @route   PUT /api/auth/users/:id
// @access  Private/Admin
exports.updateUser = asyncHandler(async (req, res, next) => {
  if (req.user.role !== 'admin') {
    return next(new ApiError('Not authorized to access this route', 403));
  }
  
  const user = await User.findById(req.params.id);
  
  if (req.user._id.toString() === req.params.id && req.body.role && req.body.role !== 'admin') {
    return next(new ApiError('Bạn không thể tự tước quyền Admin của chính mình!', 403));
  }
  if (req.user._id.toString() === req.params.id && req.body.status === 'BLOCKED') {
    return next(new ApiError('Bạn không thể tự khóa tài khoản của chính mình!', 403));
  }
  if (!user) {
    return next(new ApiError('User not found', 404));
  }

  const { role, status } = req.body;
  if (role) user.role = role;
  if (status) user.status = status;

  await user.save();

  res.status(200).json({
    success: true,
    data: user,
  });
});

exports.linkGoogle = asyncHandler(async (req, res, next) => {
  const { credential, accessToken } = req.body;
  const profile = await resolveGoogleProfile({ credential, accessToken });

  const existingOwner = await User.findOne({
    googleId: profile.googleId,
    _id: { $ne: req.user._id },
  });
  if (existingOwner) {
    return next(
      new ApiError('Tài khoản Google này đã được liên kết với người dùng khác', 409)
    );
  }

  const user = await User.findById(req.user._id).select('+password');
  if (!user) return next(new ApiError('User not found', 404));

  if (user.googleId && user.googleId !== profile.googleId) {
    return next(
      new ApiError('Tài khoản này đã liên kết một Google khác. Vui lòng hủy liên kết trước.', 409)
    );
  }

  user.googleId = profile.googleId;
  user.googleEmail = profile.email;
  await user.save();

  res.status(200).json({ success: true, data: serializeAuthUser(user) });
});

exports.unlinkGoogle = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!user) return next(new ApiError('User not found', 404));

  if (!user.googleId) {
    return next(new ApiError('Tài khoản chưa liên kết Google', 400));
  }

  if (!user.password) {
    return next(
      new ApiError('Không thể hủy liên kết Google khi tài khoản chưa có mật khẩu', 400)
    );
  }

  user.googleId = undefined;
  user.googleEmail = undefined;
  await User.updateOne(
    { _id: user._id },
    { $unset: { googleId: 1, googleEmail: 1 } }
  );

  res.status(200).json({ success: true, data: serializeAuthUser(user) });
});

exports.deleteAccount = asyncHandler(async (req, res, next) => {
  const userId = req.user._id.toString();
  
  // Verify password if user has no googleId
  const user = await User.findById(userId).select('+password');
  if (!user.googleId) {
    if (!req.body.password) {
      return next(new ApiError('Password is required to delete account', 400));
    }
    const isMatch = await user.matchPassword(req.body.password);
    if (!isMatch) {
      return next(new ApiError('Incorrect password', 401));
    }
  }

  // Delete all user data
  const Note = require('../models/Note');
  const Folder = require('../models/Folder');
  
  await Note.deleteMany({ userId });
  await Folder.deleteMany({ userId });
  await User.findByIdAndDelete(userId);

  // Delete vectors
  const embeddingService = require('../services/embeddingService');
  try {
    const { pool } = require('../config/supabase');
    const dbClient = await pool.connect();
    await dbClient.query('DELETE FROM note_embeddings WHERE user_id = $1', [userId]);
    dbClient.release();
  } catch (err) {
    console.error('Failed to delete vectors:', err.message);
  }

  res.status(200).json({ success: true, message: 'Account deleted' });
});
