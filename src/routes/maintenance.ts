import { Router } from 'express';
import {
    createMaintenance,
    deleteMaintenance,
    getMaintenance,
    updateMaintenance
} from '../controllers/maintenance';
import { authenticate } from '../middlewares/auth';

const router = Router();
router.use(authenticate);

router.post('/', createMaintenance);
router.get('/', getMaintenance);
router.delete('/:id/delete', deleteMaintenance);
router.put('/:id/update', updateMaintenance);

export default router;