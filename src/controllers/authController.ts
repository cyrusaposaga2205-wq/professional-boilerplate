import { Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { asyncHandler } from '../utils/asyncHandler';

export class AuthController {
    static register = asyncHandler(async (req: Request, res: Response) => {
        const result = await AuthService.register(req.body);
        res.status(201).json({ success: true, data: result });
    });

    static login = asyncHandler(async (req: Request, res: Response) => {
        const result = await AuthService.login(req.body.email, req.body.password);
        res.status(200).json({ success: true, data: result });
    });

    static forgotPassword = asyncHandler(async (req: Request, res: Response) => {
        const result = await AuthService.forgotPassword(req.body.email);
        res.status(200).json({ success: true, message: result.message });
    });

    static resetPassword = asyncHandler(async (req: Request, res: Response) => {
        const result = await AuthService.resetPassword(req.body.token, req.body.newPassword);
        res.status(200).json({ success: true, message: result.message });
    });
}