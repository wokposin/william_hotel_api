import { Router } from 'express';
import { syncItem, syncBill } from '../controllers/sync';
import { authenticate } from '../middlewares/auth';


const router = Router();
router.use(authenticate);

router.post('/service', syncItem);
router.post('/bills', syncBill);

export default router;
