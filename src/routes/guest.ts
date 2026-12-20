import { Router } from 'express';
import {
  updateGuest, searchGuest, fetchGuest, deleteGuest,
  guestLogin,
  guestBill,
  createGuestReview,
  fetchGuestReview,
  deleteReveiew,
  updateReveiew
} from '../controllers/guest';
import { authenticate } from '../middlewares/auth';


const router = Router();

router.post('/login', guestLogin);

router.use(authenticate);

router.put('/', updateGuest);
router.get("/bills/:billId", guestBill);
router.get("/search", searchGuest);
router.get("/", fetchGuest );
router.delete("/:id/delete", deleteGuest );

router.get("/reviews", fetchGuestReview);
router.post('/reviews', createGuestReview);
router.delete("/reviews/:id/delete", deleteReveiew);
router.put("/reviews/:id/update", updateReveiew);

export default router;