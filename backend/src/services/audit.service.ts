import prisma from '../utils/prisma';

interface AuditParams {
  userId: string;
  action: string;
  entity: string;
  entityId: string;
  oldValue?: object | null;
  newValue?: object | null;
  jobId?: string;
}

export const createAuditLog = async (params: AuditParams) => {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        oldValue: params.oldValue ?? undefined,
        newValue: params.newValue ?? undefined,
        jobId: params.jobId,
      },
    });
  } catch (err) {
    // Audit logging should never crash the main flow
    console.error('Audit log failed:', err);
  }
};
