export interface ValidationRetryOptions<T> {
    'maxRepairAttempts'?: number;
    'generate': ( attempt: number, previousOutput: string | null, previousError: string | null ) => Promise<string>;
    'parse': ( raw: string ) => T;
    'parseFallback'?: ( raw: string ) => T;
}

/**
 * Run an LLM generation with automatic validation-repair retries and an optional deterministic fallback parse.
 */
export const runWithValidationRetry = async <T>( options: ValidationRetryOptions<T> ): Promise<T> => {
    const maxRepairAttempts = options.maxRepairAttempts ?? 2;

    let lastRaw: string | null = null;
    let lastError: Error | null = null;

    for ( let attempt = 0; attempt <= maxRepairAttempts; attempt++ ) {
        const raw = await options.generate( attempt, lastRaw, lastError?.message ?? null );

        try {
            return options.parse( raw );
        } catch ( err ) {
            lastRaw = raw;
            lastError = err instanceof Error ? err : new Error( 'Failed to validate AI output.' );
        }
    }

    if ( options.parseFallback && lastRaw !== null ) {
        try {
            return options.parseFallback( lastRaw );
        } catch {
            // Fall through and rethrow the strict validation error below
        }
    }

    throw lastError ?? new Error( 'Failed to validate AI output.' );
};
