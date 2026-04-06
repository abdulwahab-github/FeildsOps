import { Response } from 'express';
import prisma from '../utils/prisma';
import { sendSuccess, sendError, sendPaginated } from '../utils/response';
import { AuthRequest } from '../middleware/auth.middleware';
import { createAuditLog } from '../services/audit.service';
import {
  notifyJobAssigned,
  notifyJobStatusChanged,
  notifyJobCreated,
  notifyNoteAdded,
} from '../services/notification.service';
import { JobStatus } from '@prisma/client';

const JOB_SELECT = {
  id: true,
  title: true,
  description: true,
  status: true,
  scheduledAt: true,
  completedAt: true,
  address: true,
  priority: true,
  createdAt: true,
  updatedAt: true,
  client: { select: { id: true, name: true, email: true, phone: true } },
  technician: { select: { id: true, name: true, email: true, phone: true } },
  createdBy: { select: { id: true, name: true, role: true } },
  notes: {
    select: {
      id: true,
      content: true,
      isInternal: true,
      createdAt: true,
      author: { select: { id: true, name: true, role: true } },
    },
    orderBy: { createdAt: 'asc' as const },
  },
};

export const createJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { title, description, clientId, technicianId, scheduledAt, address, priority } = req.body;
    const userRole = req.user!.role;
    const userId = req.user!.userId;

    if (!title || !description) {
      sendError(res, 'Title and description are required');
      return;
    }

    // Determine actual clientId
    let resolvedClientId = clientId;
    if (userRole === 'CLIENT') {
      resolvedClientId = userId; // Clients always create for themselves
    }

    if (!resolvedClientId) {
      sendError(res, 'Client ID is required');
      return;
    }

    // Validate client exists
    const client = await prisma.user.findUnique({ where: { id: resolvedClientId, role: 'CLIENT', deletedAt: null } });
    if (!client) {
      sendError(res, 'Client not found');
      return;
    }

    // Validate technician if provided
    if (technicianId) {
      const tech = await prisma.user.findUnique({ where: { id: technicianId, role: 'TECHNICIAN', deletedAt: null } });
      if (!tech) {
        sendError(res, 'Technician not found');
        return;
      }
    }

    const job = await prisma.job.create({
      data: {
        title,
        description,
        clientId: resolvedClientId,
        technicianId: userRole !== 'CLIENT' ? technicianId : undefined,
        createdById: userId,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
        address,
        priority: priority || 'NORMAL',
        status: technicianId && userRole !== 'CLIENT' ? 'ASSIGNED' : 'PENDING',
      },
      select: JOB_SELECT,
    });

    await createAuditLog({
      userId,
      action: 'CREATE_JOB',
      entity: 'Job',
      entityId: job.id,
      jobId: job.id,
      newValue: { title, status: job.status },
    });

    // Notifications
    await notifyJobCreated(job.id, resolvedClientId, title);
    if (technicianId && userRole !== 'CLIENT') {
      await notifyJobAssigned(job.id, technicianId, resolvedClientId, title);
    }

    sendSuccess(res, job, 'Job created successfully', 201);
  } catch (err) {
    console.error('Create job error:', err);
    sendError(res, 'Failed to create job', 500);
  }
};

export const getJobs = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const status = req.query.status as string;
    const priority = req.query.priority as string;
    const search = req.query.search as string;
    const technicianId = req.query.technicianId as string;
    const clientId = req.query.clientId as string;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = { deletedAt: null };
    const userRole = req.user!.role;
    const userId = req.user!.userId;

    // Scope by role
    if (userRole === 'CLIENT') where.clientId = userId;
    if (userRole === 'TECHNICIAN') where.technicianId = userId;

    // Filters
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (technicianId && userRole === 'ADMIN') where.technicianId = technicianId;
    if (clientId && userRole === 'ADMIN') where.clientId = clientId;
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          description: true,
          status: true,
          scheduledAt: true,
          address: true,
          priority: true,
          createdAt: true,
          updatedAt: true,
          client: { select: { id: true, name: true, email: true } },
          technician: { select: { id: true, name: true, email: true } },
          createdBy: { select: { id: true, name: true, role: true } },
          _count: { select: { notes: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.job.count({ where }),
    ]);

    sendPaginated(res, jobs, total, page, limit);
  } catch {
    sendError(res, 'Failed to fetch jobs', 500);
  }
};

export const getJobById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userRole = req.user!.role;
    const userId = req.user!.userId;

    const job = await prisma.job.findUnique({
      where: { id, deletedAt: null },
      select: {
        ...JOB_SELECT,
        notes: {
          where: userRole === 'CLIENT' ? { isInternal: false } : {},
          select: {
            id: true,
            content: true,
            isInternal: true,
            createdAt: true,
            author: { select: { id: true, name: true, role: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!job) {
      sendError(res, 'Job not found', 404);
      return;
    }

    // Access control
    if (userRole === 'CLIENT' && job.client.id !== userId) {
      sendError(res, 'Forbidden', 403);
      return;
    }
    if (userRole === 'TECHNICIAN' && job.technician?.id !== userId) {
      sendError(res, 'Forbidden', 403);
      return;
    }

    sendSuccess(res, job);
  } catch {
    sendError(res, 'Failed to fetch job', 500);
  }
};

export const updateJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userRole = req.user!.role;
    const userId = req.user!.userId;
    const { title, description, scheduledAt, address, priority } = req.body;

    const existing = await prisma.job.findUnique({ where: { id, deletedAt: null } });
    if (!existing) {
      sendError(res, 'Job not found', 404);
      return;
    }

    // Technicians cannot edit job metadata
    if (userRole === 'TECHNICIAN') {
      sendError(res, 'Technicians can only update job status', 403);
      return;
    }

    // Clients can only update PENDING jobs
    if (userRole === 'CLIENT') {
      if (existing.clientId !== userId) {
        sendError(res, 'Forbidden', 403);
        return;
      }
      if (existing.status !== 'PENDING') {
        sendError(res, 'Cannot edit a job that is already in progress');
        return;
      }
    }

    const updated = await prisma.job.update({
      where: { id },
      data: {
        title,
        description,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
        address,
        priority,
      },
      select: JOB_SELECT,
    });

    await createAuditLog({
      userId,
      action: 'UPDATE_JOB',
      entity: 'Job',
      entityId: id,
      jobId: id,
      oldValue: { title: existing.title, description: existing.description },
      newValue: { title: updated.title, description: updated.description },
    });

    sendSuccess(res, updated, 'Job updated');
  } catch {
    sendError(res, 'Failed to update job', 500);
  }
};

export const updateJobStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const userRole = req.user!.role;
    const userId = req.user!.userId;

    if (!status) {
      sendError(res, 'Status is required');
      return;
    }

    const validStatuses = ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED'];
    if (!validStatuses.includes(status)) {
      sendError(res, `Invalid status. Valid: ${validStatuses.join(', ')}`);
      return;
    }

    const existing = await prisma.job.findUnique({ where: { id, deletedAt: null } });
    if (!existing) {
      sendError(res, 'Job not found', 404);
      return;
    }

    // Role-based status transition rules
    if (userRole === 'TECHNICIAN') {
      if (existing.technicianId !== userId) {
        sendError(res, 'You are not assigned to this job', 403);
        return;
      }
      const allowedForTech = ['IN_PROGRESS', 'ON_HOLD', 'COMPLETED'];
      if (!allowedForTech.includes(status)) {
        sendError(res, 'Technicians can only set: IN_PROGRESS, ON_HOLD, COMPLETED');
        return;
      }
    }

    if (userRole === 'CLIENT') {
      sendError(res, 'Clients cannot change job status', 403);
      return;
    }

    const updateData: Record<string, unknown> = { status };
    if (status === 'COMPLETED') updateData.completedAt = new Date();

    const updated = await prisma.job.update({
      where: { id },
      data: updateData,
      select: JOB_SELECT,
    });

    await createAuditLog({
      userId,
      action: 'UPDATE_JOB_STATUS',
      entity: 'Job',
      entityId: id,
      jobId: id,
      oldValue: { status: existing.status },
      newValue: { status },
    });

    await notifyJobStatusChanged(
      id,
      existing.technicianId,
      existing.clientId,
      existing.title,
      status
    );

    sendSuccess(res, updated, 'Job status updated');
  } catch {
    sendError(res, 'Failed to update job status', 500);
  }
};

export const assignJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { technicianId } = req.body;

    if (!technicianId) {
      sendError(res, 'Technician ID required');
      return;
    }

    const [job, technician] = await Promise.all([
      prisma.job.findUnique({ where: { id, deletedAt: null } }),
      prisma.user.findUnique({ where: { id: technicianId, role: 'TECHNICIAN', deletedAt: null } }),
    ]);

    if (!job) {
      sendError(res, 'Job not found', 404);
      return;
    }
    if (!technician) {
      sendError(res, 'Technician not found', 404);
      return;
    }
    if (['COMPLETED', 'CANCELLED'].includes(job.status)) {
      sendError(res, 'Cannot assign a completed or cancelled job');
      return;
    }

    const wasReassigned = job.technicianId !== null && job.technicianId !== technicianId;

    const updated = await prisma.job.update({
      where: { id },
      data: { technicianId, status: JobStatus.ASSIGNED },
      select: JOB_SELECT,
    });

    await createAuditLog({
      userId: req.user!.userId,
      action: wasReassigned ? 'REASSIGN_JOB' : 'ASSIGN_JOB',
      entity: 'Job',
      entityId: id,
      jobId: id,
      oldValue: { technicianId: job.technicianId },
      newValue: { technicianId },
    });

    await notifyJobAssigned(id, technicianId, job.clientId, job.title);

    sendSuccess(res, updated, wasReassigned ? 'Job reassigned' : 'Job assigned');
  } catch {
    sendError(res, 'Failed to assign job', 500);
  }
};

export const unassignJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const job = await prisma.job.findUnique({ where: { id, deletedAt: null } });
    if (!job) {
      sendError(res, 'Job not found', 404);
      return;
    }

    const updated = await prisma.job.update({
      where: { id },
      data: { technicianId: null, status: JobStatus.PENDING },
      select: JOB_SELECT,
    });

    await createAuditLog({
      userId: req.user!.userId,
      action: 'UNASSIGN_JOB',
      entity: 'Job',
      entityId: id,
      jobId: id,
      oldValue: { technicianId: job.technicianId },
      newValue: { technicianId: null },
    });

    sendSuccess(res, updated, 'Job unassigned');
  } catch {
    sendError(res, 'Failed to unassign job', 500);
  }
};

export const softDeleteJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const job = await prisma.job.findUnique({ where: { id, deletedAt: null } });
    if (!job) {
      sendError(res, 'Job not found', 404);
      return;
    }

    if (job.status === 'IN_PROGRESS') {
      sendError(res, 'Cannot delete a job that is in progress');
      return;
    }

    await prisma.job.update({ where: { id }, data: { deletedAt: new Date() } });

    await createAuditLog({
      userId: req.user!.userId,
      action: 'DELETE_JOB',
      entity: 'Job',
      entityId: id,
      jobId: id,
    });

    sendSuccess(res, null, 'Job deleted');
  } catch {
    sendError(res, 'Failed to delete job', 500);
  }
};

export const addJobNote = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { content, isInternal } = req.body;
    const userRole = req.user!.role;
    const userId = req.user!.userId;

    if (!content) {
      sendError(res, 'Note content is required');
      return;
    }

    const job = await prisma.job.findUnique({
      where: { id, deletedAt: null },
      include: { client: true, technician: true },
    });

    if (!job) {
      sendError(res, 'Job not found', 404);
      return;
    }

    // Access control
    if (userRole === 'CLIENT' && job.clientId !== userId) {
      sendError(res, 'Forbidden', 403);
      return;
    }
    if (userRole === 'TECHNICIAN' && job.technicianId !== userId) {
      sendError(res, 'Forbidden', 403);
      return;
    }

    // Clients cannot add internal notes
    const internal = userRole === 'CLIENT' ? false : Boolean(isInternal);

    const note = await prisma.jobNote.create({
      data: { content, isInternal: internal, jobId: id, authorId: userId },
      include: { author: { select: { id: true, name: true, role: true } } },
    });

    // Notify recipients (exclude author)
    const recipientIds = [job.clientId, job.technicianId].filter(
      (uid): uid is string => uid !== null && uid !== userId
    );

    if (recipientIds.length > 0 && !internal) {
      const author = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      await notifyNoteAdded(id, recipientIds, job.title, author?.name || 'Someone');
    }

    sendSuccess(res, note, 'Note added', 201);
  } catch {
    sendError(res, 'Failed to add note', 500);
  }
};

export const getJobAuditLog = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const logs = await prisma.auditLog.findMany({
      where: { jobId: id },
      include: { user: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: 'asc' },
    });

    sendSuccess(res, logs);
  } catch {
    sendError(res, 'Failed to fetch audit log', 500);
  }
};
