import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { validateApiKey } from './auth.middleware.js';
import { rateLimitMiddleware } from './rate-limiter.middleware.js';
import { TokenService } from './token.service.js';

const app: Express = express();

// Middleware
app.use(express.json());
app.use(cors());

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        service: 'livekit-token-server',
    });
});

// Token generation schema
const TokenRequestSchema = z.object({
    deviceId: z.string().min(1).max(50),
    deviceType: z.string().min(1).max(30).optional().default('iot-device'),
});

/**
 * POST /api/token
 * Generate a LiveKit access token for IoT devices (ESP32, Raspberry Pi, Arduino, etc.)
 * 
 * Each device gets its own private room for privacy and scalability.
 * Room name is auto-generated as: {deviceType}-{deviceId}
 * 
 * Headers:
 *   X-API-Key: Required API key for authentication
 * 
 * Body:
 *   {
 *     "deviceId": "mesa-1",
 *     "deviceType": "esp32" (optional, default: "iot-device")
 *   }
 * 
 * Response:
 *   {
 *     "token": "jwt-token-string",
 *     "url": "wss://your-livekit-url",
 *     "roomName": "esp32-mesa-1",
 *     "participantName": "esp32-mesa-1",
 *     "deviceType": "esp32",
 *     "expiresIn": "6h"
 *   }
 */
app.post(
    '/api/token',
    rateLimitMiddleware,
    validateApiKey,
    async (req: Request, res: Response) => {
        try {
            // Validate request body
            const result = TokenRequestSchema.safeParse(req.body);
            console.log('Token request received:', req.body);

            if (!result.success) {
                res.status(400).json({
                    error: 'Bad Request',
                    message: 'Invalid request body',
                    details: result.error.errors,
                });
                return;
            }

            const { deviceId, deviceType = 'iot-device' } = result.data;

            // Auto-generate unique roomName (ensures privacy per device)
            const roomName = `${deviceType}-${deviceId}`;
            console.log(`Generating token for deviceId: ${deviceId}, deviceType: ${deviceType}, roomName: ${roomName}`);

            // Generate token
            const token = await TokenService.generateDeviceToken(deviceId, deviceType, roomName);
            const participantName = `${deviceType}-${deviceId}`;

            // Return token and connection info
            res.json({
                token,
                url: env.LIVEKIT_URL,
                roomName,
                participantName,
                deviceType,
                expiresIn: '6h',
            });
        } catch (error) {
            console.error('Error generating token:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: 'Failed to generate token',
            });
        }
    }
);

// 404 handler
app.use((_req: Request, res: Response) => {
    res.status(404).json({
        error: 'Not Found',
        message: 'Endpoint not found',
    });
});

// Start server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════════════════╗
║  🚀 LiveKit Token Server                               ║
╠════════════════════════════════════════════════════════╣
║  Status:       Running                                 ║
║  Port:         ${PORT}                                       ║
║  Environment:  ${process.env.NODE_ENV || 'development'}                          ║
║                                                        ║
║  Endpoints:                                            ║
║    GET  /health        - Health check                 ║
║    POST /api/token     - Generate LiveKit token       ║
║                                                        ║
║  LiveKit URL: ${env.LIVEKIT_URL}     ║
╚════════════════════════════════════════════════════════╝
    `);
});

export default app;
