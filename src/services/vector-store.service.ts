import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import type { DocumentChunk, ScoredDocument } from '../types/index.js';
import { cosineSimilarity } from '../utils/similarity.js';
import { CacheService } from './cache.service.js';
import { EmbeddingsService } from './embeddings.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface QueryCacheValue {
    embedding: number[];
    result: string;
}

/**
 * Local vector store for semantic search using pre-generated embeddings
 */
export class VectorStoreService {
    private documents: DocumentChunk[] = [];
    private isInitialized = false;
    private embeddingsService: EmbeddingsService;
    private cache: CacheService<QueryCacheValue>;

    private embeddingsFile: string;

    constructor(
        embeddingsFile?: string,
        embeddingsService?: EmbeddingsService,
        cache?: CacheService<QueryCacheValue>
    ) {
        this.embeddingsFile = embeddingsFile ?? 'restaurant-database-embeddings.json';
        this.embeddingsService = embeddingsService ?? new EmbeddingsService();
        this.cache = cache ?? new CacheService<QueryCacheValue>({
            ttl: 1000 * 60 * 30,
            maxSize: 100
        });
    }

    /**
     * Load pre-generated embeddings from cache
     */
    initialize(): void {
        if (this.isInitialized) {
            return;
        }

        const embeddingsPath = join(__dirname, '..', '..', 'data', this.embeddingsFile);

        if (!existsSync(embeddingsPath)) {
            throw new Error(
                '❌ Archivo de embeddings no encontrado.\n' +
                '   Ejecuta: pnpm generate-embeddings\n' +
                '   Esto generará el archivo: data/restaurant-database-embeddings.json'
            );
        }

        try {
            console.log('Cargando embeddings desde cache...');
            const cachedData = JSON.parse(readFileSync(embeddingsPath, 'utf-8'));

            this.documents = cachedData;
            this.isInitialized = true;
            console.log(`✓ Vector store inicializado (${this.documents.length} secciones)`);
        } catch (error) {
            throw new Error(
                `❌ Error leyendo embeddings: ${error}\n` +
                '   Regenera los embeddings con: pnpm generate-embeddings'
            );
        }
    }

    /**
     * Search for relevant information based on a query
     * 
     * @param queryText - Search query
     * @param topK - Number of top results to return
     * @returns Combined content from top results
     */
    async query(queryText: string, topK: number = 3): Promise<string> {
        if (!this.isInitialized) {
            this.initialize();
        }

        try {
            // Check cache first
            const normalizedQuery = queryText.toLowerCase().trim();
            const cached = this.cache.get(normalizedQuery);

            if (cached) {
                console.log('✓ Query encontrada en cache');
                return cached.result;
            }

            // Generate embedding for the query
            const queryEmbedding = await this.embeddingsService.generateEmbedding(queryText);

            // Calculate similarity scores for all documents
            const scoredDocs: ScoredDocument[] = this.documents
                .filter(doc => doc.embedding)
                .map(doc => ({
                    content: doc.content,
                    score: cosineSimilarity(queryEmbedding, doc.embedding!),
                }))
                .sort((a, b) => b.score - a.score)
                .slice(0, topK);

            // Combine top results
            const topResult = scoredDocs
                .map(doc => doc.content)
                .join('\n\n');

            const result = topResult || 'No se encontró información relevante.';

            // Cache the result
            this.cache.set(normalizedQuery, { embedding: queryEmbedding, result });

            return result;
        } catch (error) {
            console.error('Error en la búsqueda:', error);
            return 'Error al buscar información.';
        }
    }

}

// Create a singleton instance
export const vectorStore = new VectorStoreService();
