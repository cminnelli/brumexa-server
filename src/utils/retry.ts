/**
 * Retry configuration options
 */
export interface RetryOptions {
    /** Maximum number of retry attempts (default: 3) */
    maxRetries?: number;
    /** Initial delay in milliseconds (default: 1000) */
    initialDelay?: number;
    /** Maximum delay in milliseconds (default: 10000) */
    maxDelay?: number;
    /** Multiplier for exponential backoff (default: 2) */
    backoffMultiplier?: number;
    /** Function to determine if error should trigger retry (default: always retry) */
    shouldRetry?: (error: any) => boolean;
}

/**
 * Execute a function with exponential backoff retry logic
 * 
 * @param fn - Async function to execute
 * @param options - Retry configuration options
 * @returns Result of the function execution
 * @throws Last error if all retries are exhausted
 */
export async function withRetry<T>(
    fn: () => Promise<T>,
    options: RetryOptions = {}
): Promise<T> {
    const {
        maxRetries = 3,
        initialDelay = 1000,
        maxDelay = 10000,
        backoffMultiplier = 2,
        shouldRetry = () => true,
    } = options;

    let lastError: any;
    let delay = initialDelay;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;

            // Don't retry if this is the last attempt or if error is not retryable
            if (attempt === maxRetries || !shouldRetry(error)) {
                throw error;
            }

            console.warn(
                `Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms. Error:`,
                error instanceof Error ? error.message : error
            );

            // Wait before retrying
            await new Promise(resolve => setTimeout(resolve, delay));

            // Exponential backoff with cap
            delay = Math.min(delay * backoffMultiplier, maxDelay);
        }
    }

    throw lastError;
}

/**
 * Helper to determine if an error is retryable (network/rate limit errors)
 */
export function isRetryableError(error: any): boolean {
    if (!error) return false;

    const message = error.message?.toLowerCase() || '';
    const statusCode = error.status || error.statusCode;

    // Retry on network errors
    if (
        message.includes('network') ||
        message.includes('timeout') ||
        message.includes('econnreset') ||
        message.includes('econnrefused')
    ) {
        return true;
    }

    // Retry on rate limiting and server errors
    if (statusCode === 429 || statusCode === 503 || statusCode === 500) {
        return true;
    }

    return false;
}
