import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../../config/env.js';
import { isRetryableError, withRetry } from '../utils/retry.js';

/**
 * Service for generating embeddings using Google's Gemini model
 */
export class EmbeddingsService {
    private genAI: GoogleGenerativeAI;
    private model;

    constructor() {
        this.genAI = new GoogleGenerativeAI(env.GOOGLE_API_KEY);
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-embedding-001' });
    }

    /**
     * Generate embedding vector for a given text
     * 
     * @param text - Text to generate embedding for
     * @returns Embedding vector (array of numbers)
     */
    async generateEmbedding(text: string): Promise<number[]> {
        return withRetry(
            async () => {
                const result = await this.model.embedContent(text);
                const embedding = result.embedding.values;

                if (!embedding) {
                    throw new Error('Failed to generate embedding for text');
                }

                return embedding;
            },
            {
                maxRetries: 3,
                initialDelay: 1000,
                shouldRetry: isRetryableError,
            }
        );
    }

    /**
     * Generate embeddings for multiple texts in batch
     * 
     * @param texts - Array of texts to generate embeddings for
     * @returns Array of embedding vectors
     */
    async generateEmbeddings(texts: string[]): Promise<number[][]> {
        const embeddings: number[][] = [];

        for (const text of texts) {
            const embedding = await this.generateEmbedding(text);
            embeddings.push(embedding);
        }

        return embeddings;
    }
}
