import { Router } from 'express';
import {
  staffRequest, fetchAllRequest, requestDecision,
  deleteRequest,
} from '../controllers/staff-requests';
import { authenticate } from '../middlewares/auth';


const router = Router();
router.use(authenticate);

router.post('/:type', staffRequest);
router.get('/:type', fetchAllRequest);

router.put('/:type/:requestId/:action', requestDecision);
router.delete('/:type/:requestId/delete', deleteRequest);

export default router;