import { Router } from 'express';
import { deletePayRoll, getPayRoll } from '../controllers/payroll';
import { authenticate } from '../middlewares/auth';

const router = Router();
router.use(authenticate);

router.get('/', getPayRoll);
router.delete('/:id/delete', deletePayRoll);

export default router;