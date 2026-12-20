import { Router } from 'express';
import { clearBill, guestBill } from '../controllers/clearBill';
import { authenticate } from '../middlewares/auth';

const router = Router();
router.use(authenticate);

router.post('/clear', clearBill);
router.get("/:billId", guestBill);

export default router;