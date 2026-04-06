import prisma from '../utils/prisma';
import { NotificationType } from '@prisma/client';

interface CreateNotificationParams {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  jobId?: string;
}

export const createNotification = async (params: CreateNotificationParams) => {
  const notification = await prisma.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      jobId: params.jobId,
    },
  });

  // Log to console (simulates email/webhook in dev)
  console.log(`\n📬 NOTIFICATION [${params.type}] → User ${params.userId}`);
  console.log(`   Title: ${params.title}`);
  console.log(`   Message: ${params.message}\n`);

  return notification;
};

export const notifyJobAssigned = async (jobId: string, technicianId: string, clientId: string, jobTitle: string) => {
  await Promise.all([
    createNotification({
      userId: technicianId,
      type: NotificationType.JOB_ASSIGNED,
      title: 'New Job Assigned',
      message: `You have been assigned to job: "${jobTitle}"`,
      jobId,
    }),
    createNotification({
      userId: clientId,
      type: NotificationType.JOB_ASSIGNED,
      title: 'Technician Assigned',
      message: `A technician has been assigned to your job: "${jobTitle}"`,
      jobId,
    }),
  ]);
};

export const notifyJobStatusChanged = async (
  jobId: string,
  technicianId: string | null,
  clientId: string,
  jobTitle: string,
  newStatus: string
) => {
  const statusLabel = newStatus.replace(/_/g, ' ').toLowerCase();

  const notifications = [
    createNotification({
      userId: clientId,
      type: NotificationType.JOB_STATUS_CHANGED,
      title: 'Job Status Updated',
      message: `Your job "${jobTitle}" status changed to: ${statusLabel}`,
      jobId,
    }),
  ];

  if (technicianId) {
    notifications.push(
      createNotification({
        userId: technicianId,
        type: NotificationType.JOB_STATUS_CHANGED,
        title: 'Job Status Updated',
        message: `Job "${jobTitle}" status changed to: ${statusLabel}`,
        jobId,
      })
    );
  }

  await Promise.all(notifications);
};

export const notifyJobCreated = async (jobId: string, clientId: string, jobTitle: string) => {
  await createNotification({
    userId: clientId,
    type: NotificationType.JOB_CREATED,
    title: 'Job Created',
    message: `Your service request "${jobTitle}" has been created and is pending assignment.`,
    jobId,
  });
};

export const notifyNoteAdded = async (
  jobId: string,
  recipientIds: string[],
  jobTitle: string,
  authorName: string
) => {
  await Promise.all(
    recipientIds.map((userId) =>
      createNotification({
        userId,
        type: NotificationType.JOB_NOTE_ADDED,
        title: 'New Note on Job',
        message: `${authorName} added a note to job: "${jobTitle}"`,
        jobId,
      })
    )
  );
};
