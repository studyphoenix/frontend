const SPECIAL_CHAR_MAP: Record<string, string> = {
    'ß': 'ss',
    'Æ': 'AE',
    'æ': 'ae',
    'Œ': 'OE',
    'œ': 'oe',
    'Ø': 'O',
    'ø': 'o',
    'Ł': 'L',
    'ł': 'l',
    'Đ': 'D',
    'đ': 'd',
    'Ð': 'D',
    'ð': 'd',
    'Þ': 'Th',
    'þ': 'th'
};
const ACADEMIC_ABBREVIATIONS: Array<[RegExp, string]> = [
    [
        /\bProbability\b/gi,
        'Prob.'
    ],
    [
        /\bAlgorithms\b/gi,
        'Algos'
    ],
    [
        /\bAlgorithm\b/gi,
        'Algo'
    ],
    [
        /\bIntroduction\b/gi,
        'Intro'
    ],
    [
        /\bFoundations\b/gi,
        'Basics'
    ],
    [
        /\bFundamentals\b/gi,
        'Basics'
    ],
    [
        /\bDistributions\b/gi,
        'Dist.'
    ],
    [
        /\bDistribution\b/gi,
        'Dist.'
    ],
    [
        /\bOptimization\b/gi,
        'Opt.'
    ],
    [
        /\bProgramming\b/gi,
        'Prog.'
    ],
    [
        /\bApplications\b/gi,
        'Apps'
    ],
    [
        /\bEquations\b/gi,
        'Eqs'
    ],
    [
        /\bDifferential\b/gi,
        'Diff.'
    ],
    [
        /\bApproximation\b/gi,
        'Approx.'
    ],
    [
        /\bRandomization\b/gi,
        'Rand.'
    ],
    [
        /\bRandomized\b/gi,
        'Rand.'
    ],
    [
        /\bComplexity\b/gi,
        'Compl.'
    ],
    [
        /\bCryptography\b/gi,
        'Crypto'
    ],
    [
        /\bInformation\b/gi,
        'Info'
    ],
    [
        /\bRepresentation\b/gi,
        'Repr.'
    ],
    [
        /\bArchitecture\b/gi,
        'Arch.'
    ],
    [
        /\bManagement\b/gi,
        'Mgmt'
    ],
    [
        /\bCommunication\b/gi,
        'Comm.'
    ],
    [
        /\bSynchronization\b/gi,
        'Sync'
    ],
    [
        /\bVerification\b/gi,
        'Verif.'
    ],
    [
        /\bImplementation\b/gi,
        'Impl.'
    ],
    [
        /\bTransformation\b/gi,
        'Transform'
    ],
    [
        /\bTransformations\b/gi,
        'Transforms'
    ],
    [
        /\bAnalysis\b/gi,
        'Anal.'
    ]
];

export const isPrintableAscii = ( text: string ): boolean => ( /^[\x20-\x7E]+$/ ).test( text );

/**
 * Extract the JSON object string from raw LLM output, tolerating markdown fences and surrounding prose.
 */
export const extractJsonPayload = ( raw: string ): string => {
    const fenceMatch = raw.match( /```(?:json)?\s*([\s\S]*?)\s*```/i );

    if ( fenceMatch ) {
        return fenceMatch[1].trim();
    }

    const trimmed = raw.trim();
    const firstBrace = trimmed.indexOf( '{' );
    const lastBrace = trimmed.lastIndexOf( '}' );

    if ( firstBrace >= 0 && lastBrace > firstBrace ) {
        return trimmed.slice( firstBrace, lastBrace + 1 );
    }

    return trimmed;
};

/**
 * Fold diacritics and typographic punctuation into printable ASCII so valid topic names are preserved.
 */
export const normalizeSubtopicName = ( raw: string ): string => {
    const replaced = raw
        .replace( /[\u2018\u2019\u201A\u201B]/g, '\'' )
        .replace( /[\u201C\u201D\u201E\u201F]/g, '"' )
        .replace( /[\u2013\u2014\u2212]/g, '-' )
        .replace( /\u2026/g, '...' )
        .replace( /\u00D7/g, 'x' )
        .replace( /\u2192/g, '->' )
        .replace( /[ßÆæŒœØøŁłĐđÐðÞþ]/g, ch => SPECIAL_CHAR_MAP[ch] ?? ch );

    return replaced
        .normalize( 'NFKD' )
        .replace( /[\u0300-\u036f]/g, '' )
        .replace( /[^\x20-\x7E]/g, '' )
        .replace( /\s+/g, ' ' )
        .trim();
};

/**
 * Shorten an overlong subtopic title using standard academic abbreviations before falling back to truncation.
 */
export const shortenSubtopicName = ( name: string, maxLen = 22 ): string => {
    if ( name.length <= maxLen ) {
        return name;
    }

    let current = name;

    for ( const [
        pattern,
        replacement
    ] of ACADEMIC_ABBREVIATIONS ) {
        current = current.replace( pattern, replacement ).replace( /\s+/g, ' ' )
            .trim();

        if ( current.length <= maxLen ) {
            return current;
        }
    }

    const lastSpace = current.slice( 0, maxLen + 1 ).lastIndexOf( ' ' );

    if ( lastSpace > 0 ) {
        const wordTrimmed = current.slice( 0, lastSpace ).replace( /[&,\-:/\s]+$/, '' );

        if ( wordTrimmed.length >= Math.floor( maxLen * 0.6 ) && wordTrimmed.length <= maxLen ) {
            return wordTrimmed;
        }
    }

    const hardTrimmed = current.slice( 0, Math.max( 1, maxLen - 1 ) ).replace( /[&,\-:/\s]+$/, '' );

    return `${ hardTrimmed }.`;
};

/**
 * Shorten a candidate name to fit within maxLen while remaining unique against takenLower.
 */
export const ensureUniqueShortName = (
    candidate: string,
    takenLower: Set<string>,
    maxLen = 22
): string => {
    const shortened = shortenSubtopicName( candidate, maxLen );

    if ( !takenLower.has( shortened.toLowerCase() ) ) {
        return shortened;
    }

    let suffixNum = 2;

    while ( true ) {
        const suffix = ` ${ suffixNum }`;
        const base = shortened.slice( 0, Math.max( 1, maxLen - suffix.length ) ).trimEnd();
        const next = `${ base }${ suffix }`;

        if ( !takenLower.has( next.toLowerCase() ) ) {
            return next;
        }

        suffixNum++;
    }
};
