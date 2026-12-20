import { Router } from 'express';
import { startPayment, verifyTransaction } from '../controllers/payment';
import { authenticate } from '../middlewares/auth';


const router = Router();

router.post('/initiate', startPayment);
router.get("/verify/:reference", verifyTransaction);


export default router;