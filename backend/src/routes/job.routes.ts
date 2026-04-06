import { Router } from 'express';
import {
  createJob, getJobs, getJobById, updateJob,
  updateJobStatus, assignJob, unassignJob,
  softDeleteJob, addJobNote, getJobAuditLog,
} from '../controllers/job.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', getJobs);
router.post('/', createJob);

router.get('/:id', getJobById);
router.patch('/:id', updateJob);
router.delete('/:id', authorize('ADMIN'), softDeleteJob);

router.patch('/:id/status', updateJobStatus);
router.patch('/:id/assign', authorize('ADMIN'), assignJob);
router.patch('/:id/unassign', authorize('ADMIN'), unassignJob);

router.post('/:id/notes', addJobNote);
router.get('/:id/audit', authorize('ADMIN'), getJobAuditLog);

export default router;
