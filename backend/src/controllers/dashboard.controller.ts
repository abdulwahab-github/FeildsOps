import { Response } from 'express';
import prisma from '../utils/prisma';
import { sendSuccess, sendError } from '../utils/response';
import { AuthRequest } from '../middleware/auth.middleware';

export const getAdminDashboard = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const [
      totalJobs,
      jobsByStatus,
      jobsByPriority,
      totalTechnicians,
      totalClients,
      recentJobs,
      topTechnicians,
      overdueJobs,
    ] = await Promise.all([
      prisma.job.count({ where: { deletedAt: null } }),
      prisma.job.groupBy({ by: ['status'], where: { deletedAt: null }, _count: true }),
      prisma.job.groupBy({ by: ['priority'], where: { deletedAt: null }, _count: true }),
      prisma.user.count({ where: { role: 'TECHNICIAN', isActive: true, deletedAt: null } }),
      prisma.user.count({ where: { role: 'CLIENT', isActive: true, deletedAt: null } }),
      prisma.job.findMany({
        where: { deletedAt: null },
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, title: true, status: true, priority: true, createdAt: true,
          client: { select: { name: true } },
          technician: { select: { name: true } },
        },
      }),
      prisma.user.findMany({
        where: { role: 'TECHNICIAN', deletedAt: null },
        select: {
          id: true,
          name: true,
          _count: { select: { technicianJobs: { where: { deletedAt: null } } } },
        },
        orderBy: { technicianJobs: { _count: 'desc' } },
        take: 5,
      }),
      prisma.job.count({
        where: {
          deletedAt: null,
          scheduledAt: { lt: new Date() },
          status: { notIn: ['COMPLETED', 'CANCELLED'] },
        },
      }),
    ]);

    const statusMap: Record<string, number> = {};
    jobsByStatus.forEach((s) => { statusMap[s.status] = s._count; });

    const priorityMap: Record<string, number> = {};
    jobsByPriority.forEach((p) => { priorityMap[p.priority] = p._count; });

    sendSuccess(res, {
      summary: {
        totalJobs,
        totalTechnicians,
        totalClients,
        overdueJobs,
        unassignedJobs: statusMap['PENDING'] || 0,
        inProgressJobs: statusMap['IN_PROGRESS'] || 0,
        completedJobs: statusMap['COMPLETED'] || 0,
      },
      jobsByStatus: statusMap,
      jobsByPriority: priorityMap,
      recentJobs,
      topTechnicians: topTechnicians.map((t) => ({
        id: t.id,
        name: t.name,
        jobCount: t._count.technicianJobs,
      })),
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    sendError(res, 'Failed to fetch dashboard data', 500);
  }
};

export const getTechnicianDashboard = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;

    const [myJobs, jobsByStatus, recentActivity] = await Promise.all([
      prisma.job.count({ where: { technicianId: userId, deletedAt: null } }),
      prisma.job.groupBy({
        by: ['status'],
        where: { technicianId: userId, deletedAt: null },
        _count: true,
      }),
      prisma.job.findMany({
        where: { technicianId: userId, deletedAt: null },
        take: 5,
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true, title: true, status: true, scheduledAt: true, updatedAt: true,
          client: { select: { name: true } },
        },
      }),
    ]);

    const statusMap: Record<string, number> = {};
    jobsByStatus.forEach((s) => { statusMap[s.status] = s._count; });

    sendSuccess(res, {
      summary: {
        totalAssigned: myJobs,
        inProgress: statusMap['IN_PROGRESS'] || 0,
        completed: statusMap['COMPLETED'] || 0,
        pending: statusMap['ASSIGNED'] || 0,
      },
      jobsByStatus: statusMap,
      recentActivity,
    });
  } catch {
    sendError(res, 'Failed to fetch dashboard', 500);
  }
};
