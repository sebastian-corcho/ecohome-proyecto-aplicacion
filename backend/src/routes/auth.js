import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { authenticateToken, createToken } from '../auth.js';
import { findUserByUsername } from '../db.js';

export const authRouter = Router();

authRouter.post('/login', async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'Usuario y contrasena son obligatorios' });
    }

    const user = await findUserByUsername(username);
    const validPassword = user ? await bcrypt.compare(password, user.password_hash) : false;

    if (!user || !validPassword) {
      return res.status(401).json({ error: 'Credenciales invalidas' });
    }

    return res.json({
      token: createToken(user),
      user: { id: user.id, username: user.username, role: user.role },
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.get('/me', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});
