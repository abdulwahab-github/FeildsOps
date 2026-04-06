import { PrismaClient, JobStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const rounds = 12;

  // Create Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@fieldops.com' },
    update: {},
    create: {
      email: 'admin@fieldops.com',
      password: await bcrypt.hash('Admin123!', rounds),
      name: 'System Admin',
      role: 'ADMIN',
      phone: '+1-555-0100',
    },
  });

  // Create Technicians
  const tech1 = await prisma.user.upsert({
    where: { email: 'john.tech@fieldops.com' },
    update: {},
    create: {
      email: 'john.tech@fieldops.com',
      password: await bcrypt.hash('Tech123!', rounds),
      name: 'John Carter',
      role: 'TECHNICIAN',
      phone: '+1-555-0101',
    },
  });

  const tech2 = await prisma.user.upsert({
    where: { email: 'sarah.tech@fieldops.com' },
    update: {},
    create: {
      email: 'sarah.tech@fieldops.com',
      password: await bcrypt.hash('Tech123!', rounds),
      name: 'Sarah Mitchell',
      role: 'TECHNICIAN',
      phone: '+1-555-0102',
    },
  });

  // Create Clients
  const client1 = await prisma.user.upsert({
    where: { email: 'acme@example.com' },
    update: {},
    create: {
      email: 'acme@example.com',
      password: await bcrypt.hash('Client123!', rounds),
      name: 'Acme Corporation',
      role: 'CLIENT',
      phone: '+1-555-0200',
    },
  });

  const client2 = await prisma.user.upsert({
    where: { email: 'globex@example.com' },
    update: {},
    create: {
      email: 'globex@example.com',
      password: await bcrypt.hash('Client123!', rounds),
      name: 'Globex Industries',
      role: 'CLIENT',
      phone: '+1-555-0201',
    },
  });

  // Create Jobs
  const job1 = await prisma.job.upsert({
    where: { id: 'seed-job-001' },
    update: {},
    create: {
      id: 'seed-job-001',
      title: 'HVAC System Repair',
      description: 'The main HVAC unit on floor 3 is making unusual noise and not cooling effectively. Needs full inspection and repair.',
      status: JobStatus.IN_PROGRESS,
      clientId: client1.id,
      technicianId: tech1.id,
      createdById: admin.id,
      address: '123 Business Park, Suite 300, New York, NY 10001',
      priority: 'HIGH',
      scheduledAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
    },
  });

  const job2 = await prisma.job.upsert({
    where: { id: 'seed-job-002' },
    update: {},
    create: {
      id: 'seed-job-002',
      title: 'Fire Suppression System Inspection',
      description: 'Annual inspection of fire suppression system throughout the building. Check all sprinkler heads, pressure levels and control valves.',
      status: JobStatus.ASSIGNED,
      clientId: client2.id,
      technicianId: tech2.id,
      createdById: admin.id,
      address: '456 Industrial Ave, Brooklyn, NY 11201',
      priority: 'NORMAL',
      scheduledAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    },
  });

  const job3 = await prisma.job.upsert({
    where: { id: 'seed-job-003' },
    update: {},
    create: {
      id: 'seed-job-003',
      title: 'Electrical Panel Upgrade',
      description: 'Upgrade the main electrical panel from 100A to 200A service. Replace breakers and install new subpanel.',
      status: JobStatus.PENDING,
      clientId: client1.id,
      createdById: client1.id,
      address: '789 Commerce Blvd, Queens, NY 11354',
      priority: 'URGENT',
      scheduledAt: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
    },
  });

  const job4 = await prisma.job.upsert({
    where: { id: 'seed-job-004' },
    update: {},
    create: {
      id: 'seed-job-004',
      title: 'Plumbing Leak Repair',
      description: 'Water leak detected in the basement utility room. Needs immediate attention.',
      status: JobStatus.COMPLETED,
      clientId: client2.id,
      technicianId: tech1.id,
      createdById: admin.id,
      address: '456 Industrial Ave, Brooklyn, NY 11201',
      priority: 'HIGH',
      completedAt: new Date(),
    },
  });

  const job5 = await prisma.job.upsert({
    where: { id: 'seed-job-005' },
    update: {},
    create: {
      id: 'seed-job-005',
      title: 'Security Camera Installation',
      description: 'Install 8 new IP security cameras and connect to existing NVR system.',
      status: JobStatus.ON_HOLD,
      clientId: client1.id,
      technicianId: tech2.id,
      createdById: admin.id,
      address: '123 Business Park, Suite 300, New York, NY 10001',
      priority: 'LOW',
    },
  });

  // Add notes to jobs
  await prisma.jobNote.createMany({
    skipDuplicates: true,
    data: [
      {
        id: 'seed-note-001',
        content: 'Initial inspection done. Compressor capacitor is faulty. Part ordered.',
        isInternal: false,
        jobId: job1.id,
        authorId: tech1.id,
      },
      {
        id: 'seed-note-002',
        content: 'Part arrived. Will complete repair tomorrow morning.',
        isInternal: true,
        jobId: job1.id,
        authorId: tech1.id,
      },
      {
        id: 'seed-note-003',
        content: 'Please ensure all sprinkler heads are accessible. Boxes have been moved.',
        isInternal: false,
        jobId: job2.id,
        authorId: client2.id,
      },
      {
        id: 'seed-note-004',
        content: 'Equipment shortage. Awaiting delivery of camera mounts.',
        isInternal: true,
        jobId: job5.id,
        authorId: tech2.id,
      },
    ],
  });

  // Seed notifications
  await prisma.notification.createMany({
    skipDuplicates: true,
    data: [
      {
        id: 'seed-notif-001',
        userId: tech1.id,
        type: 'JOB_ASSIGNED',
        title: 'New Job Assigned',
        message: 'You have been assigned to job: "HVAC System Repair"',
        jobId: job1.id,
        isRead: true,
      },
      {
        id: 'seed-notif-002',
        userId: client1.id,
        type: 'JOB_CREATED',
        title: 'Job Created',
        message: 'Your service request "Electrical Panel Upgrade" has been created and is pending assignment.',
        jobId: job3.id,
        isRead: false,
      },
      {
        id: 'seed-notif-003',
        userId: tech2.id,
        type: 'JOB_ASSIGNED',
        title: 'New Job Assigned',
        message: 'You have been assigned to job: "Security Camera Installation"',
        jobId: job5.id,
        isRead: false,
      },
    ],
  });

  console.log('\n✅ Seed complete!\n');
  console.log('👤 Demo Accounts:');
  console.log('   Admin:      admin@fieldops.com       / Admin123!');
  console.log('   Technician: john.tech@fieldops.com   / Tech123!');
  console.log('   Technician: sarah.tech@fieldops.com  / Tech123!');
  console.log('   Client:     acme@example.com         / Client123!');
  console.log('   Client:     globex@example.com       / Client123!\n');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
