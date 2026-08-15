import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { findUserById } from './db.js';

export function createToken(user) {
  return jwt.sign(
    { username: user.username, role: user.role },
    config.jwtSecret,
    { subject: String(user.id), expiresIn: config.jwtExpiresIn },
  );
}

export function getBearerToken(value) {
  if (typeof value !== 'string') return null;
  const [scheme, token] = value.split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : null;
}

export function verifyToken(token) {
  if (!token) throw new Error('Token ausente');
  return jwt.verify(token, config.jwtSecret);
}

export async function authenticateToken(req, res, next) {
  try {
    const token = getBearerToken(req.headers.authorization);
    const payload = verifyToken(token);
    const user = await findUserById(payload.sub);

    if (!user) {
      return res.status(401).json({ error: 'Usuario no encontrado' });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Token invalido o expirado' });
  }
}
