import dotenv from 'dotenv';
import process from 'node:process';

dotenv.config({ path: '.env.local' });

export const env = {
    GOOGLE_API_KEY: process.env.GOOGLE_API_KEY || '',
    LIVEKIT_URL: process.env.LIVEKIT_URL || '',
    LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY || '',
    LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET || '',
    RASPBERRY_API_KEY: process.env.RASPBERRY_API_KEY || '',
} as const;

// validate required env variables
const requiredEnvVars = [
    'GOOGLE_API_KEY',
    'LIVEKIT_URL',
    'LIVEKIT_API_KEY',
    'LIVEKIT_API_SECRET',
    'RASPBERRY_API_KEY',
];

for (const varName of requiredEnvVars) {
    if (!env[varName as keyof typeof env]) {
        throw new Error(`Missing required environment variable: ${varName}`);
    }
}
