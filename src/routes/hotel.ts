import { Router } from 'express';
import {
  createHotel, upsertSetting, fetchHotelSetting,
  fetchHotel,
  upsertHotelAdminsPermission,
  guestBookRoom
} from '../controllers/hotel';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.post('/', createHotel);
router.post('/admins', upsertHotelAdminsPermission);
router.post('/:subdomain/book-room', guestBookRoom);
router.get('/settings', authenticate, fetchHotelSetting);
router.post('/settings/:category', authenticate, upsertSetting);
router.get('/:subdomain',  fetchHotel);


export default router;
