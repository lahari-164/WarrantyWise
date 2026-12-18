import jwt from 'jsonwebtoken';
import env from '../config/env.js';

// Creates a signed, expiring JWT containing only the user id
const generateToken = (userId) =>
  jwt.sign({ id: userId.toString() }, env.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn,
  });

export default generateToken;