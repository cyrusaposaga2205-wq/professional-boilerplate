import bcrypt from 'bcrypt';
import { AppDataSource } from '../config/data-source';
import { User } from '../entities/User';
import { ConflictError, ValidationError } from '../utils/errors';
import { createLogger } from '../utils/logger';
import { createAuthToken, hashAuthToken } from '../utils/authTokens';
import {
  sendAdminAccountCreatedEmail,
  sendPasswordChangedEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
  sendVerificationReminderEmail,
} from './emailService';
import { isConfiguredAdminEmail } from '../utils/adminBootstrap';

const logger = createLogger('VerificationService');
const userRepository = AppDataSource.getRepository(User);

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  age?: number;
}

export class VerificationService {
  /**
   * Register new user and send verification email
   */
  static async register(input: RegisterInput) {
    const { name, email, password, age } = input;

    // 1. Check if email already exists
    const existing = await userRepository.findOne({ where: { email } });
    if (existing) {
      throw new ConflictError('Email already registered');
    }

    // 2. Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 3. Generate verification token
    const verification = createAuthToken();
    const verificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    const isBootstrapAdmin = isConfiguredAdminEmail(email);

    // 4. Create user (unverified)
    const user = userRepository.create({
      name,
      email,
      password: hashedPassword,
      age,
      role: isBootstrapAdmin ? 'admin' : 'user',
      isVerified: false,
      verificationToken: verification.tokenHash,
      verificationTokenExpiry,
    });

    await userRepository.save(user);

    // 5. Send verification email
    await sendVerificationEmail(email, verification.token);
    logger.info('Verification email sent', { userId: user.id });
    if (isBootstrapAdmin) {
      try {
        await sendAdminAccountCreatedEmail(user.email, user.name);
      } catch {
        logger.warn('Admin account registered but notification email could not be sent', {
          userId: user.id,
        });
      }
    }

    return {
      message: 'Registration successful. Please check your email to verify your account.',
      userId: user.id,
    };
  }

  /**
   * Verify email with token
   */
  static async verifyEmail(token: string) {
    // 1. Find user by token
    const user = await userRepository.findOne({
      where: { verificationToken: hashAuthToken(token) },
    });

    if (!user) {
      throw new ValidationError('Invalid verification token');
    }

    // 2. Check if already verified
    if (user.isVerified) {
      throw new ValidationError('Email already verified');
    }

    // 3. Check token expiry
    if (!user.verificationTokenExpiry || user.verificationTokenExpiry < new Date()) {
      throw new ValidationError('Verification token has expired. Please request a new one.');
    }

    // 4. Mark as verified and clear token
    user.isVerified = true;
    const promotedToAdmin = isConfiguredAdminEmail(user.email) && user.role !== 'admin';
    if (isConfiguredAdminEmail(user.email)) {
      user.role = 'admin';
    }
    user.verificationToken = null;
    user.verificationTokenExpiry = null;

    await userRepository.save(user);

    logger.info('Email verified successfully', { userId: user.id, email: user.email });
    if (promotedToAdmin) {
      try {
        await sendAdminAccountCreatedEmail(user.email, user.name);
      } catch {
        logger.warn('Configured admin account promoted but notification email could not be sent', {
          userId: user.id,
        });
      }
    }

    return { message: 'Email verified successfully. You can now log in.' };
  }

  /**
   * Resend verification email
   */
  static async resendVerification(email: string) {
    const user = await userRepository.findOne({ where: { email } });

    if (!user) {
      // Don't reveal if email exists (security)
      return { message: 'If an eligible account exists, this request is being processed.' };
    }

    if (user.isVerified) {
      if (isConfiguredAdminEmail(user.email) && user.role !== 'admin') {
        user.role = 'admin';
        await userRepository.save(user);
        try {
          await sendAdminAccountCreatedEmail(user.email, user.name);
        } catch {
          logger.warn('Configured admin account promoted but notification email could not be sent', {
            userId: user.id,
          });
        }
      }
      return { message: 'If an eligible account exists, this request is being processed.' };
    }

    // Generate new token
    const verification = createAuthToken();
    const verificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

    user.verificationToken = verification.tokenHash;
    user.verificationTokenExpiry = verificationTokenExpiry;

    await userRepository.save(user);

    try {
      await sendVerificationReminderEmail(email, verification.token);
      logger.info('Verification email resent', { userId: user.id });
    } catch {
      logger.warn('Verification email could not be resent', { userId: user.id });
    }

    return { message: 'If an eligible account exists, this request is being processed.' };
  }

  /**
   * Request password reset
   */
  static async forgotPassword(email: string) {
    const user = await userRepository.findOne({ where: { email } });

    // Always return success (prevent email enumeration)
    if (!user) {
      return { message: 'If an eligible account exists, this request is being processed.' };
    }

    if (!user.isVerified) {
      return { message: 'If an eligible account exists, this request is being processed.' };
    }

    // Generate reset token
    const reset = createAuthToken();
    const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    user.resetPasswordToken = reset.tokenHash;
    user.resetPasswordExpiry = resetTokenExpiry;

    await userRepository.save(user);

    try {
      await sendPasswordResetEmail(email, reset.token);
      logger.info('Password reset email sent', { userId: user.id });
    } catch {
      logger.warn('Password reset email could not be sent', { userId: user.id });
    }

    return { message: 'If an eligible account exists, this request is being processed.' };
  }

  /**
   * Reset password with token
   */
  static async resetPassword(token: string, newPassword: string) {
    // 1. Find user by token
    const user = await userRepository.findOne({
      where: { resetPasswordToken: hashAuthToken(token) },
    });

    if (!user) {
      throw new ValidationError('Invalid reset token');
    }

    // 2. Check token expiry
    if (!user.resetPasswordExpiry || user.resetPasswordExpiry < new Date()) {
      throw new ValidationError('Reset token has expired. Please request a new one.');
    }

    // 3. Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // 4. Update password and clear token
    user.password = hashedPassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpiry = null;

    await userRepository.save(user);

    logger.info('Password reset successfully', { userId: user.id, email: user.email });
    try {
      await sendPasswordChangedEmail(user.email, user.name);
    } catch {
      logger.warn('Password changed but notification email could not be sent', {
        userId: user.id,
      });
    }

    return { message: 'Password reset successfully. You can now log in with your new password.' };
  }
}