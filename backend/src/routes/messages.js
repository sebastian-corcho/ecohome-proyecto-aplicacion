import { Router } from 'express';
import { authenticateToken } from '../auth.js';
import { getRecentMessages } from '../db.js';

export const messagesRouter = Router();

messagesRouter.get('/', authenticateToken, async (req, res, next) => {
  try {
    const requestedLimit = Number(req.query.limit || 10);
    const limit = Math.max(1, Math.min(Number.isFinite(requestedLimit) ? requestedLimit : 10, 50));
    const messages = await getRecentMessages(limit);
    return res.json({ messages, count: messages.length });
  } catch (error) {
    return next(error);
  }
});
