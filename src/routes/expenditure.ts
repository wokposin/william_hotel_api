import { Router } from 'express';
import {
    createExpenditure,
    deleteExpenditure,
    deleteExpenseCategory,
    getExpenditures,
    updateExpenditure,
} from '../controllers/expenditure';
import { authenticate } from '../middlewares/auth';

const router = Router();
router.use(authenticate);

router.post('/', createExpenditure);

router.get('/', getExpenditures);

router.delete('/:id/delete', deleteExpenditure);
router.delete(
    '/:id/delete-category',
    deleteExpenseCategory
);
router.put('/:id/update', updateExpenditure);

export default router;