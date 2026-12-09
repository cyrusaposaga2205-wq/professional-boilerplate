import crypto from 'crypto';

export const createAuthToken = () => {
    const token = crypto.randomBytes(32).toString('hex');
    return {
        token,
        tokenHash: hashAuthToken(token),
    };
};

export const hashAuthToken = (token: string) =>
    crypto.createHash('sha256').update(token).digest('hex');
