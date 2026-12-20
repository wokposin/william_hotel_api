import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import { getSales, approveSale } from '../controllers/sale';

const router = Router();
router.use(authenticate);

router.put('/approve', approveSale);
router.get('/', getSales);

export default router;
