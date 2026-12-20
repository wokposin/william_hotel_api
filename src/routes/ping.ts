import { Router } from 'express';
import { ping } from '../controllers/ping';
//import { authenticate } from '../middlewares/auth';

const router = Router();

//router.use(authenticate);

router.get('/', ping);

export default router;
