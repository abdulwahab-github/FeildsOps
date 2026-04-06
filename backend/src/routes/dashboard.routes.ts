import { Router } from 'express';
import { getAdminDashboard, getTechnicianDashboard } from '../controllers/dashboard.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/admin', authorize('ADMIN'), getAdminDashboard);
router.get('/technician', authorize('TECHNICIAN', 'ADMIN'), getTechnicianDashboard);

export default router;
