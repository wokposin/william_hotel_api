import { Router } from 'express';
import { createCategory } from '../controllers/service-category';
import { createItem, deleteItem, fetchItemAvaialable, updateItem } from '../controllers/service';
//import { getUpdatedItem } from '../controllers/sync-controller';
import { authenticate } from '../middlewares/auth';

const router = Router();
router.use(authenticate);

router.post('/categories', createCategory);
router.post('/:type', createItem);
router.delete('/:type', deleteItem);
router.get('/', fetchItemAvaialable);
router.put('/:type/:itemId', updateItem);
//router.post('/sync/update-items', getUpdatedItem);

export default router;
