import { Router } from 'express';
import {
  createRoom, updateRoom, bookRoom, checkOut, deleteRoom,
  fetchRoom, checkRoomConflict, fetchAvailableRoom
} from '../controllers/room';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.get('/available', fetchAvailableRoom);

router.use(authenticate);

router.post('/', createRoom);
router.put('/:id/update', updateRoom);
router.delete('/:id/delete', deleteRoom);
router.put('/:id/checkout', checkOut);
router.post('/book', bookRoom);
router.get('/:id', fetchRoom);
router.post('/:id/check-availability', checkRoomConflict);

export default router;
