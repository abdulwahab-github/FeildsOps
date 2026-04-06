import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, TokenPayload } from '../utils/jwt';
import { sendError } from '../utils/response';
import prisma from '../utils/prisma';

export interface AuthRequest extends Request {
  user?: TokenPayload & { id: string };
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      sendError(res, 'Access token required', 401);
      return;
    }

    const payload = verifyAccessToken(token);

    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: payload.userId, deletedAt: null },
      select: { id: true, isActive: true },
    });

    if (!user || !user.isActive) {
      sendError(res, 'Account not found or deactivated', 401);
      return;
    }

    req.user = { ...payload, id: payload.userId };
    next();
  } catch {
    sendError(res, 'Invalid or expired access token', 401);
  }
};

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendError(res, 'Unauthorized', 401);
      return;
    }

    if (!roles.includes(req.user.role)) {
      sendError(res, 'Insufficient permissions for this action', 403);
      return;
    }

    next();
  };
};
