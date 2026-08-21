import { Router } from 'express';
import { authenticateToken } from '../auth.js';
import { getUserProductStats } from '../db.js';

export const usersRouter = Router();

usersRouter.get('/me/stats', authenticateToken, async (req, res, next) => {
  try {
    const productCount = await getUserProductStats(req.user.id);
    return res.json({
      user: req.user,
      product_count: productCount,
    });
  } catch (error) {
    return next(error);
  }
});
