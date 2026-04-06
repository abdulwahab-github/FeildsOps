import { Router } from 'express';
import {
  createUser, getUsers, getUserById,
  updateUser, softDeleteUser, getTechnicians, getClients,
} from '../controllers/user.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/technicians', getTechnicians);
router.get('/clients', getClients);

router.get('/', authorize('ADMIN'), getUsers);
router.post('/', authorize('ADMIN'), createUser);
router.get('/:id', authorize('ADMIN'), getUserById);
router.patch('/:id', updateUser);
router.delete('/:id', authorize('ADMIN'), softDeleteUser);

export default router;
