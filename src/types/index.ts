/**
 * Represents a document chunk with its content and embedding vector
 */
export interface DocumentChunk {
    content: string;
    embedding?: number[];
}

/**
 * Represents a document with similarity score
 */
export interface ScoredDocument {
    content: string;
    score: number;
}
