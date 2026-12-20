import { Router } from 'express';
import {
  createVendor,
  deleteVendor,
  fetchVendor,
  updateVendor
} from '../controllers/vendor';
import { authenticate } from '../middlewares/auth';


const router = Router();
router.use(authenticate);

router.post('/', createVendor);
router.get('/', fetchVendor);
router.delete("/:id/delete", deleteVendor);
router.put("/:id/update", updateVendor);

export default router;
