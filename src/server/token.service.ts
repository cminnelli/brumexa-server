import { AccessToken } from 'livekit-server-sdk';
import { env } from '../../config/env.js';

export interface TokenOptions {
    roomName: string;
    participantName: string;
    participantMetadata?: string;
}

/**
 * Service for generating LiveKit access tokens
 */
export class TokenService {
    /**
     * Generate a LiveKit access token for a participant
     *
     * @param options - Token generation options
     * @returns JWT access token string
     */
    static async generateToken(options: TokenOptions): Promise<string> {
        const { roomName, participantName, participantMetadata } = options;

        // Create access token
        const token = new AccessToken(
            env.LIVEKIT_API_KEY,
            env.LIVEKIT_API_SECRET,
            {
                identity: participantName,
                name: participantName,
                ...(participantMetadata && { metadata: participantMetadata }),
            }
        );

        // Grant permissions
        token.addGrant({
            room: roomName,
            roomJoin: true,
            canPublish: true,
            canSubscribe: true,
            canPublishData: true,
        });

        // Token expires in 6 hours
        token.ttl = '6h';

        return await token.toJwt();
    }

    /**
     * Generate a token for an IoT device (ESP32, Raspberry Pi, Arduino, etc.)
     *
     * @param deviceId - Unique device identifier
     * @param deviceType - Type of device (e.g., 'esp32', 'raspberry-pi', 'arduino')
     * @param roomName - Room to join
     * @returns JWT access token string
     */
    static async generateDeviceToken(
        deviceId: string,
        deviceType: string = 'iot-device',
        roomName: string
    ): Promise<string> {
        return await this.generateToken({
            roomName,
            participantName: `${deviceType}-${deviceId}`,
            participantMetadata: JSON.stringify({
                deviceType,
                deviceId,
                timestamp: Date.now(),
            }),
        });
    }
}
