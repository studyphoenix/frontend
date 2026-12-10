type SurveyParams = Record<string, string | number | null>;

export interface StudySurveyLink {
    'url': string | null;
    'error': string | null;
}

export const buildStudySurveyLink = ( baseUrl: string | undefined, params: SurveyParams ): StudySurveyLink => {
    if ( !baseUrl?.trim() ) {
        return {
            'url': null,
            'error': 'The survey URL has not been configured.'
        };
    }

    for ( const [
        key,
        value
    ] of Object.entries( params ) ) {
        if ( value === null || ( typeof value === 'string' && !value.trim() ) ) {
            return {
                'url': null,
                'error': `The survey link is missing the "${ key }" value.`
            };
        }
    }

    try {
        const url = new URL( baseUrl );

        for ( const [
            key,
            value
        ] of Object.entries( params ) ) {
            url.searchParams.set( key, String( value ) );
        }

        return {
            'url': url.toString(),
            'error': null
        };
    } catch {
        return {
            'url': null,
            'error': 'The configured survey URL is invalid.'
        };
    }
};
