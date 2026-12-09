import { Router } from 'express';
import { VerificationController } from '../controllers/verificationController';
import { validate } from '../middleware/validate';
import { emailSchema } from '../dto/verification.dto';
import { asyncHandler } from '../utils/asyncHandler';


export const verificationRoutes = Router();


// GET /api/auth/verify-email - Verify email with token
verificationRoutes.get(
   '/verify-email',
   asyncHandler(VerificationController.verifyEmail)
);


// POST /api/auth/resend-verification - Resend verification email
verificationRoutes.post(
   '/resend-verification',
   validate(emailSchema),
   asyncHandler(VerificationController.resendVerification)
);


