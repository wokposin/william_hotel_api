import { Router } from 'express';
import {
  updateBooking, deleteBookedRoom,
  deleteBooking, extendBooking, checkinGuest,
} from '../controllers/booking';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.use(authenticate);

router.put('/:id/update', updateBooking);
router.delete('/:id/delete', deleteBookedRoom);
router.delete('/:id/delete-all', deleteBooking);
router.post('/:id/checkin',  checkinGuest);
router.post('/:id/extend', extendBooking);

export default router;
