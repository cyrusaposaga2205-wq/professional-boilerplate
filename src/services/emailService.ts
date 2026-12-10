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
const mailjetApiConfigured = smtpConfigured
    && config.email.smtp.host.toLowerCase() === 'in-v3.mailjet.com';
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

function getMailjetSender() {
    const match = config.email.from.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
    if (!match) {
        return { Email: config.email.from.trim() };
    }

    const Name = match[1].trim().replace(/^['"]|['"]$/g, '');
    return {
        Email: match[2].trim(),
        ...(Name ? { Name } : {}),
    };
}

async function sendWithMailjetApi(to: string, subject: string, html: string) {
    const user = config.email.smtp.user;
    const pass = config.email.smtp.pass;
    if (!user || !pass) {
        throw new Error('Mailjet API credentials are not configured');
    }

    const response = await fetch('https://api.mailjet.com/v3.1/send', {
        method: 'POST',
        headers: {
            Authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            Messages: [{
                From: getMailjetSender(),
                To: [{ Email: to }],
                Subject: subject,
                HTMLPart: html,
            }],
        }),
    });

    const responseText = await response.text();
    let result: {
        Messages?: Array<{
            Status?: string;
            To?: Array<{ MessageID?: number | string }>;
        }>;
    };
    try {
        result = JSON.parse(responseText) as typeof result;
    } catch {
        throw new Error(`Mailjet API returned HTTP ${response.status} with an invalid response`);
    }

    if (!response.ok) {
        throw new Error(`Mailjet API returned HTTP ${response.status}: ${responseText.slice(0, 500)}`);
    }

    const message = result.Messages?.[0];
    if (message?.Status !== 'success') {
        throw new Error('Mailjet API did not accept the email');
    }

    const messageId = message.To?.[0]?.MessageID;
    logger.info('Email accepted by Mailjet API', {
        recipient: to,
        subject,
        ...(messageId !== undefined ? { messageId } : {}),
    });
    return result;
}

export async function sendEmail(to: string, subject: string, html: string) {
    try {
        // Mailjet's SMTP credentials also authenticate its HTTPS API, which works on Render Free.
        if (mailjetApiConfigured) {
            return await sendWithMailjetApi(to, subject, html);
        }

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
                throw new Error('SMTP provider did not return a message ID');
            }

            logger.info('Email accepted by SMTP provider', {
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
