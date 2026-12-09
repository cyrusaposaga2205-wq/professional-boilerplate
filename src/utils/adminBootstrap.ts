import { config } from '../config/env';

export const isConfiguredAdminEmail = (email: string): boolean =>
    Boolean(config.admin.email)
    && email.trim().toLowerCase() === config.admin.email?.trim().toLowerCase();
