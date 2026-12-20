import { Router } from 'express';
import {
  createUser, fetchUser, updateUser, deleteUser,
  activateDeactivateUser, upsertPermission, sendMail,
  upsertSetting,
  assignStaffId
} from '../controllers/user';
import { upsertRoster, fetchRoster, getUserRoster } from '../controllers/roster';
import { fetchUserRequest }  from '../controllers/staff-requests';
import { authenticate } from '../middlewares/auth';
import {  getUserPayroll, sharePayslip, upsertPayroll } from '../controllers/payroll';


const router = Router();
router.use(authenticate);

router.get('/', fetchUser);
router.get('/rosters', fetchRoster);
router.get('/:id/roster', getUserRoster);
router.get('/payrolls', getUserPayroll);
router.get('/:type', fetchUserRequest);

router.post('/', createUser);
router.post('/:id/permissions', upsertPermission);
router.post('/:id/rosters', upsertRoster);
router.post('/assign-id', assignStaffId);
router.post('/:id/payroll', upsertPayroll);
router.post('/settings', upsertSetting);
router.post('/send-mail', sendMail);
router.post('/share-payslip', sharePayslip);

router.put('/', updateUser);
router.put('/:id/:action', activateDeactivateUser);

router.delete('/:id/delete', deleteUser);

export default router;
