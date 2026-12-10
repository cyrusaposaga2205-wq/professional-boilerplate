import { Resend } from 'resend';
import nodemailer from 'nodemailer';
import { config } from '../config/env';
import { createLogger } from '../utils/logger';
import {
    adminAccountCreatedEmail,
    passwordChangedEmail,
    passwordResetEmail,
    verificationEmail,
} from './emailTemplates';

const resend = config.email.apiKey ? new Resend(config.email.apiKey) : null;
const smtpConfigured = Boolean(config.email.smtp.user && config.email.smtp.pass);
const smtpTransport = smtpConfigured
    ? nodemailer.createTransport({
        host: config.email.smtp.host,
        port: config.email.smtp.port,
        secure: config.email.smtp.secure,
        auth: {
            user: config.email.smtp.user,
            pass: config.email.smtp.pass,
        },
    })
    : null;
const logger = createLogger('EmailService');

export async function sendEmail(to: string, subject: string, html: string) {
    try {
        // Prefer the HTTP API on hosts where outbound SMTP is restricted.
        if (resend) {
            const { data, error } = await resend.emails.send({
                from: config.email.from,
                to,
                subject,
                html,
            });

            if (error) {
                throw new Error(error.message);
            }

            if (!data?.id) {
                throw new Error('Resend API did not return a message ID');
            }

            logger.info('Email accepted by Resend API', {
                recipient: to,
                subject,
                messageId: data.id,
            });
            return data;
        }

        if (smtpTransport) {
            const info = await smtpTransport.sendMail({
                from: config.email.from,
                to,
                subject,
                html,
            });

            if (!info.messageId) {
                throw new Error('Gmail SMTP did not return a message ID');
            }

            logger.info('Email accepted by Gmail SMTP', {
                recipient: to,
                subject,
                messageId: info.messageId,
            });
            return info;
        }

        throw new Error('No email provider is configured');
    } catch (error) {
        logger.error('Email delivery request failed', {
            recipient: to,
            subject,
            error: error instanceof Error ? error.message : 'Unknown email error',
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
