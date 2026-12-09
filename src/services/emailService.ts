import nodemailer from 'nodemailer';
import { config } from '../config/env';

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

// 1. Verification Email
export const sendVerificationEmail = async (to: string, token: string) => {
    const verifyLink = `${config.frontendUrl}/verify-email?token=${token}`;

    const mailOptions = {
        from: `"Flowtrack" <${config.email.from}>`,
        to: to,
        subject: 'Verify your Flowtrack Account',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ece7dc; border-radius: 10px;">
                <h2 style="color: #0b1a33;">Welcome to Flowtrack!</h2>
                <p style="color: #6b7280; line-height: 1.6;">Please click the button below to verify your email address and activate your account:</p>
                <a href="${verifyLink}" style="display: inline-block; padding: 12px 24px; background-color: #14a08e; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0;">Verify Email</a>
                <p style="color: #6b7280; font-size: 13px;">This link will expire in 24 hours.</p>
            </div>
        `
    };

    await transporter.sendMail(mailOptions);
};

// 2. Password Reset Email
export const sendPasswordResetEmail = async (to: string, token: string) => {
    const resetLink = `${config.frontendUrl}/auth/reset-password?token=${token}`;

    const mailOptions = {
        from: `"Flowtrack" <${config.email.from}>`,
        to: to,
        subject: 'Reset your Flowtrack Password',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ece7dc; border-radius: 10px;">
                <h2 style="color: #0b1a33;">Password Reset Request</h2>
                <p style="color: #6b7280; line-height: 1.6;">You requested to reset your password. Click the button below to set a new one:</p>
                <a href="${resetLink}" style="display: inline-block; padding: 12px 24px; background-color: #14a08e; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 20px 0;">Reset Password</a>
                <p style="color: #6b7280; font-size: 13px;">If you didn't request this, you can safely ignore this email.</p>
            </div>
        `
    };

    await transporter.sendMail(mailOptions);
};

export class EmailService {
    static sendVerificationEmail = sendVerificationEmail;
    static sendPasswordResetEmail = sendPasswordResetEmail;
}