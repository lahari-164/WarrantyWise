import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';
import { AppError, asyncHandler } from '../utils/appError.js';
import { cleanString, getBody, validateEmail, validatePassword } from '../utils/validationUtils.js';

const SALT_ROUNDS = 12;
// Used to keep login timing similar when the email does not exist
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', SALT_ROUNDS);

const userResponse = (user) => ({
  _id: String(user._id),
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const register = asyncHandler(async (req, res) => {
  const body = getBody(req);
  const name = cleanString(body.name, 'Name', { required: true, min: 2, max: 60 });
  const email = validateEmail(body.email);
  const password = validatePassword(body.password);

  if (await User.exists({ email })) throw new AppError('An account with this email already exists', 409);

  const hashed = await bcrypt.hash(password, SALT_ROUNDS);
  // A race between two identical registrations is caught by the unique index (error code 11000 -> 409)
  const user = await User.create({ name, email, password: hashed });

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    data: { user: userResponse(user), token: generateToken(user._id) },
  });
});

export const login = asyncHandler(async (req, res) => {
  const body = getBody(req);
  // Only plain strings are accepted, so objects like {"$ne": ""} can never reach the query
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) throw new AppError('Email and password are required', 400);

  const user = await User.findOne({ email }).select('+password');
  const passwordOk =
    Buffer.byteLength(password, 'utf8') <= 72 && (await bcrypt.compare(password, user ? user.password : DUMMY_HASH));

  if (!user || !passwordOk) throw new AppError('Invalid email or password', 401);

  res.json({
    success: true,
    message: 'Login successful',
    data: { user: userResponse(user), token: generateToken(user._id) },
  });
});

export const getProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, message: 'Profile fetched successfully', data: { user: userResponse(req.user) } });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const body = getBody(req);
  if (body.name === undefined && body.email === undefined) {
    throw new AppError('Provide a name and/or email to update', 400);
  }
  const user = await User.findById(req.user._id);

  if (body.name !== undefined) user.name = cleanString(body.name, 'Name', { required: true, min: 2, max: 60 });
  if (body.email !== undefined) {
    const email = validateEmail(body.email);
    if (email !== user.email) {
      if (await User.exists({ email, _id: { $ne: user._id } })) {
        throw new AppError('An account with this email already exists', 409);
      }
      user.email = email;
    }
  }
  await user.save();

  res.json({ success: true, message: 'Profile updated successfully', data: { user: userResponse(user) } });
});

export const changePassword = asyncHandler(async (req, res) => {
  const body = getBody(req);
  if (typeof body.currentPassword !== 'string' || !body.currentPassword) {
    throw new AppError('Current password is required', 400);
  }
  const newPassword = validatePassword(body.newPassword, 'New password');

  const user = await User.findById(req.user._id).select('+password');
  const currentOk =
    Buffer.byteLength(body.currentPassword, 'utf8') <= 72 && (await bcrypt.compare(body.currentPassword, user.password));
  if (!currentOk) throw new AppError('Current password is incorrect', 400);
  if (body.currentPassword === newPassword) throw new AppError('New password must be different from the current password', 400);

  user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await user.save();

  res.json({ success: true, message: 'Password changed successfully', data: {} });
});