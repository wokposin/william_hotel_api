import { Router } from 'express';
import {
  updateBookedRoom, deleteBookedRoom,
  deleteBooking, extendBooking, checkinGuest,
  updateBooking,
} from '../controllers/booking';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.use(authenticate);

router.put('/:id/update', updateBookedRoom);
router.put('/:id/update-booking', updateBooking);
router.delete('/:id/delete', deleteBookedRoom);
router.delete('/:id/delete-all', deleteBooking);
router.post('/:id/checkin',  checkinGuest);
router.post('/:id/extend', extendBooking);

export default router;
