import type { NextFunction, Request, Response } from 'express';

/**
 * Request rate limiter (simple in-memory implementation)
 */
class RateLimiter {
    private requests: Map<string, number[]> = new Map();
    private readonly maxRequests: number;
    private readonly windowMs: number;

    constructor(maxRequests: number = 10, windowMs: number = 60000) {
        this.maxRequests = maxRequests;
        this.windowMs = windowMs;
    }

    isAllowed(identifier: string): boolean {
        const now = Date.now();
        const requests = this.requests.get(identifier) || [];

        // Remove expired timestamps
        const validRequests = requests.filter(timestamp => now - timestamp < this.windowMs);

        if (validRequests.length >= this.maxRequests) {
            return false;
        }

        validRequests.push(now);
        this.requests.set(identifier, validRequests);

        return true;
    }

    reset(identifier: string): void {
        this.requests.delete(identifier);
    }

    clear(): void {
        this.requests.clear();
    }

    getStats(): { totalIdentifiers: number; maxRequests: number; windowMs: number } {
        return {
            totalIdentifiers: this.requests.size,
            maxRequests: this.maxRequests,
            windowMs: this.windowMs,
        };
    }
}

const limiter = new RateLimiter(10, 60000); // 10 requests per minute

/**
 * Middleware to apply rate limiting
 */
export function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const identifier = req.ip || 'unknown';

    if (!limiter.isAllowed(identifier)) {
        res.status(429).json({
            error: 'Too Many Requests',
            message: 'Rate limit exceeded. Try again later.',
        });
        return;
    }

    next();
}

/**
 * Export limiter instance for testing/management
 */
export { limiter };
