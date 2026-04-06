import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../utils/prisma';
import { sendSuccess, sendError, sendPaginated } from '../utils/response';
import { AuthRequest } from '../middleware/auth.middleware';
import { createAuditLog } from '../services/audit.service';

export const createUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { email, password, name, role, phone } = req.body;

    if (!email || !password || !name || !role) {
      sendError(res, 'Email, password, name and role are required');
      return;
    }

    const validRoles = ['ADMIN', 'TECHNICIAN', 'CLIENT'];
    if (!validRoles.includes(role)) {
      sendError(res, 'Invalid role. Must be ADMIN, TECHNICIAN, or CLIENT');
      return;
    }

    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      sendError(res, 'Email already in use');
      return;
    }

    const rounds = parseInt(process.env.BCRYPT_ROUNDS || '12');
    const hashed = await bcrypt.hash(password, rounds);

    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        password: hashed,
        name,
        role,
        phone,
      },
      select: { id: true, email: true, name: true, role: true, phone: true, isActive: true, createdAt: true },
    });

    await createAuditLog({
      userId: req.user!.userId,
      action: 'CREATE_USER',
      entity: 'User',
      entityId: user.id,
      newValue: { email: user.email, name: user.name, role: user.role },
    });

    sendSuccess(res, user, 'User created successfully', 201);
  } catch (err) {
    console.error('Create user error:', err);
    sendError(res, 'Failed to create user', 500);
  }
};

export const getUsers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const role = req.query.role as string;
    const search = req.query.search as string;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = { deletedAt: null };
    if (role) where.role = role;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        select: { id: true, email: true, name: true, role: true, phone: true, isActive: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);

    sendPaginated(res, users, total, page, limit);
  } catch {
    sendError(res, 'Failed to fetch users', 500);
  }
};

export const getUserById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const user = await prisma.user.findUnique({
      where: { id, deletedAt: null },
      select: { id: true, email: true, name: true, role: true, phone: true, isActive: true, createdAt: true },
    });

    if (!user) {
      sendError(res, 'User not found', 404);
      return;
    }

    sendSuccess(res, user);
  } catch {
    sendError(res, 'Failed to fetch user', 500);
  }
};

export const updateUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { name, phone, isActive } = req.body;

    const existing = await prisma.user.findUnique({ where: { id, deletedAt: null } });
    if (!existing) {
      sendError(res, 'User not found', 404);
      return;
    }

    // Non-admins can only update themselves
    if (req.user!.role !== 'ADMIN' && req.user!.userId !== id) {
      sendError(res, 'Forbidden', 403);
      return;
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { name, phone, isActive },
      select: { id: true, email: true, name: true, role: true, phone: true, isActive: true },
    });

    await createAuditLog({
      userId: req.user!.userId,
      action: 'UPDATE_USER',
      entity: 'User',
      entityId: id,
      oldValue: { name: existing.name, phone: existing.phone, isActive: existing.isActive },
      newValue: { name: updated.name, phone: updated.phone, isActive: updated.isActive },
    });

    sendSuccess(res, updated, 'User updated');
  } catch {
    sendError(res, 'Failed to update user', 500);
  }
};

export const softDeleteUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({ where: { id, deletedAt: null } });
    if (!user) {
      sendError(res, 'User not found', 404);
      return;
    }

    if (user.id === req.user!.userId) {
      sendError(res, 'Cannot delete your own account');
      return;
    }

    await prisma.user.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });

    await createAuditLog({
      userId: req.user!.userId,
      action: 'DELETE_USER',
      entity: 'User',
      entityId: id,
    });

    sendSuccess(res, null, 'User deactivated');
  } catch {
    sendError(res, 'Failed to delete user', 500);
  }
};

export const getTechnicians = async (_req: Request, res: Response): Promise<void> => {
  try {
    const technicians = await prisma.user.findMany({
      where: { role: 'TECHNICIAN', isActive: true, deletedAt: null },
      select: { id: true, name: true, email: true, phone: true },
      orderBy: { name: 'asc' },
    });
    sendSuccess(res, technicians);
  } catch {
    sendError(res, 'Failed to fetch technicians', 500);
  }
};

export const getClients = async (_req: Request, res: Response): Promise<void> => {
  try {
    const clients = await prisma.user.findMany({
      where: { role: 'CLIENT', isActive: true, deletedAt: null },
      select: { id: true, name: true, email: true, phone: true },
      orderBy: { name: 'asc' },
    });
    sendSuccess(res, clients);
  } catch {
    sendError(res, 'Failed to fetch clients', 500);
  }
};
