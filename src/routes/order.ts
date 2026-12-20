import { Router } from 'express';
import { createOrder, removeOrderItem } from '../controllers/order';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.use(authenticate);

router.post("/", createOrder);
router.delete("/:id/items", removeOrderItem);

export default router;
