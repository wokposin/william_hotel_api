import { Router } from 'express';
import {
  login, changePassword, logout,
  requestResetPassword, verifyToken,
  verifySubdomain,
} from '../controllers/auth';
import {
  generatePasskeyRegistrationOptions,
  verifyPasskeyRegistration,
  generateAuthPasskeyOptions,
  verifyAuthPasskey
} from '../controllers/biometricAuth';
import { authenticate } from '../middlewares/auth';

const router = Router();

router.post('/login', login);
router.delete('/logout', logout);

router.put('/reset-password/confirm', authenticate, changePassword);
router.post("/reset-password/request", requestResetPassword);
router.get("/verify", verifyToken);
router.post("/verify/subdomain", verifySubdomain);
router.post(
  "/passkeys/register/options",
  authenticate,
  generatePasskeyRegistrationOptions
);

router.post(
  "/passkeys/register/verify",
  authenticate,
  verifyPasskeyRegistration
);

router.post(
  "/passkeys/login/options",
  generateAuthPasskeyOptions
);

router.post(
  "/passkeys/login/verify",
  verifyAuthPasskey
);

export default router;