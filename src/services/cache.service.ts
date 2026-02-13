/**
 * Configuration options for cache service
 */
export interface CacheOptions {
    /** Time to live in milliseconds (default: 30 minutes) */
    ttl?: number;
    /** Maximum number of entries (default: 100) */
    maxSize?: number;
}

/**
 * Cache entry with timestamp
 */
interface CacheEntry<T> {
    value: T;
    timestamp: number;
}

/**
 * Generic LRU cache service with TTL support
 */
export class CacheService<T> {
    private cache: Map<string, CacheEntry<T>> = new Map();
    private readonly ttl: number;
    private readonly maxSize: number;

    constructor(options: CacheOptions = {}) {
        this.ttl = options.ttl ?? 1000 * 60 * 30; // 30 minutes
        this.maxSize = options.maxSize ?? 100;
    }

    /**
     * Get value from cache if exists and not expired
     */
    get(key: string): T | null {
        const entry = this.cache.get(key);
        if (!entry) return null;

        // Check if cache is expired
        if (Date.now() - entry.timestamp > this.ttl) {
            this.cache.delete(key);
            return null;
        }

        return entry.value;
    }

    /**
     * Set value in cache with LRU eviction
     */
    set(key: string, value: T): void {
        // LRU eviction: remove oldest entry if cache is full
        if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
            const firstKey = this.cache.keys().next().value;
            if (firstKey) {
                this.cache.delete(firstKey);
            }
        }

        this.cache.set(key, {
            value,
            timestamp: Date.now(),
        });
    }

    /**
     * Check if key exists in cache and is not expired
     */
    has(key: string): boolean {
        return this.get(key) !== null;
    }

    /**
     * Remove entry from cache
     */
    delete(key: string): boolean {
        return this.cache.delete(key);
    }

    /**
     * Clear all cache entries
     */
    clear(): void {
        this.cache.clear();
    }

    /**
     * Get current cache size
     */
    size(): number {
        return this.cache.size;
    }

    /**
     * Get cache statistics
     */
    getStats(): { size: number; maxSize: number; ttl: number } {
        return {
            size: this.cache.size,
            maxSize: this.maxSize,
            ttl: this.ttl,
        };
    }
}
