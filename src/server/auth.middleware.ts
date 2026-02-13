import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';

/**
 * Middleware to validate API key for ESP32 authentication
 */
export function validateApiKey(req: Request, res: Response, next: NextFunction): void {
    const apiKey = req.headers['x-api-key'] as string;

    if (!apiKey) {
        res.status(401).json({
            error: 'Unauthorized',
            message: 'API key is required. Include X-API-Key header.',
        });
        return;
    }

    if (apiKey !== env.RASPBERRY_API_KEY) {
        res.status(403).json({
            error: 'Forbidden',
            message: 'Invalid API key.',
        });
        return;
    }

    next();
}

