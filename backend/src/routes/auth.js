import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { authenticateToken, createToken } from '../auth.js';
import { createUser, findUserByUsername } from '../db.js';

export const authRouter = Router();

function publicUser(user) {
  return { id: user.id, username: user.username, role: user.role };
}

function parseCredentials(body) {
  const username = typeof body?.username === 'string'
    ? body.username.trim().toLowerCase()
    : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  return { username, password };
}

function validUsername(username) {
  return /^[a-z0-9_]{3,30}$/.test(username);
}

function validPassword(password) {
  return password.length >= 8 && password.length <= 72;
}

authRouter.post('/signup', async (req, res, next) => {
  try {
    const { username, password } = parseCredentials(req.body);
    if (!validUsername(username)) {
      return res.status(400).json({
        error: 'El usuario debe tener entre 3 y 30 caracteres: letras, numeros o guion bajo',
      });
    }
    if (!validPassword(password)) {
      return res.status(400).json({ error: 'La contrasena debe tener entre 8 y 72 caracteres' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    // El rol publico es siempre cliente; cualquier role enviado por el cliente se ignora.
    const user = await createUser({ username, passwordHash, role: 'cliente' });
    return res.status(201).json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'El nombre de usuario ya esta registrado' });
    }
    return next(error);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const { username, password } = parseCredentials(req.body);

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
      user: publicUser(user),
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.get('/me', authenticateToken, (req, res) => {
  res.json({ user: publicUser(req.user) });
});
