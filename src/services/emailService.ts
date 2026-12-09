import nodemailer from 'nodemailer';
import { config } from '../config/env';
import { createLogger } from '../utils/logger';
import {
    adminAccountCreatedEmail,
    passwordChangedEmail,
    passwordResetEmail,
    verificationEmail,
} from './emailTemplates';

const transporter = nodemailer.createTransport({
    host: config.email.host,
    port: config.email.port,
    secure: config.email.port === 465,
    requireTLS: config.email.port !== 465,
    tls: { rejectUnauthorized: true },
    auth: {
        user: config.email.user,
        pass: config.email.pass,
    },
});
const logger = createLogger('EmailService');

export async function sendEmail(to: string, subject: string, html: string) {
    try {
        const info = await transporter.sendMail({
            from: config.email.from,
            to,
            subject,
            html,
        });

        if (info.accepted.length === 0) {
            throw new Error('SMTP server did not accept the recipient');
        }

        logger.info('Email accepted by SMTP server', {
            recipient: to,
            subject,
            messageId: info.messageId,
        });
        return info;
    } catch (error) {
        logger.error('Email delivery request failed', {
            recipient: to,
            subject,
            error: error instanceof Error ? error.message : 'Unknown SMTP error',
        });
        throw error;
    }
}

export const sendVerificationEmail = (to: string, token: string) => {
    const verificationUrl = new URL('/verify-email', config.frontendUrl);
    verificationUrl.searchParams.set('token', token);

    return sendEmail(
        to,
        'Verify Your Email Address',
        verificationEmail(verificationUrl.toString(), false)
    );
};

export const sendVerificationReminderEmail = (to: string, token: string) => {
    const verificationUrl = new URL('/verify-email', config.frontendUrl);
    verificationUrl.searchParams.set('token', token);

    return sendEmail(
        to,
        'Resend: Verify Your Email Address',
        verificationEmail(verificationUrl.toString(), true)
    );
};

export const sendPasswordResetEmail = (to: string, token: string) => {
    const resetUrl = new URL('/auth/reset-password', config.frontendUrl);
    resetUrl.searchParams.set('token', token);

    return sendEmail(to, 'Reset Your Password', passwordResetEmail(resetUrl.toString()));
};

export const sendPasswordChangedEmail = (to: string, name: string) =>
    sendEmail(to, 'Your Password Was Changed', passwordChangedEmail(name));

export const sendAdminAccountCreatedEmail = (to: string, name: string) => {
    const loginUrl = new URL('/auth/login', config.frontendUrl);
    return sendEmail(to, 'Your Administrator Account Is Ready', adminAccountCreatedEmail(name, loginUrl.toString()));
};

export class EmailService {
    static sendVerificationEmail = sendVerificationEmail;
    static sendVerificationReminderEmail = sendVerificationReminderEmail;
    static sendPasswordResetEmail = sendPasswordResetEmail;
    static sendPasswordChangedEmail = sendPasswordChangedEmail;
    static sendAdminAccountCreatedEmail = sendAdminAccountCreatedEmail;
}
