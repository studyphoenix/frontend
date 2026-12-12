import assert from 'node:assert/strict';
import {
    parseAndValidateTechTree
} from '../techtree/create-validator.ts';
import {
    runWithValidationRetry
} from '../techtree/retry.ts';
import test from 'node:test';

const makeTreeJson = ( secondName: string ): string => JSON.stringify( {
    'subject': 'Algorithms',
    'subtopics': [
        {
            'id': 1,
            'name': 'Asymptotics',
            'layer': 0
        },
        {
            'id': 2,
            'name': secondName,
            'layer': 1
        },
        {
            'id': 3,
            'name': 'Greedy Choice',
            'layer': 2
        },
        {
            'id': 4,
            'name': 'Dynamic Prog.',
            'layer': 3
        }
    ],
    'edges': [
        {
            'from': 1,
            'to': 2
        },
        {
            'from': 2,
            'to': 3
        },
        {
            'from': 3,
            'to': 4
        }
    ]
} );

test( 'returns immediately on first valid attempt', async () => {
    let calls = 0;

    const result = await runWithValidationRetry( {
        'generate': async () => {
            calls++;

            return makeTreeJson( 'Graph Search' );
        },
        'parse': raw => parseAndValidateTechTree( raw )
    } );

    assert.equal( calls, 1 );
    assert.equal( result.subtopics[1].name, 'Graph Search' );
} );

test( 'retries with repair context on validation failure and succeeds on second attempt', async () => {
    let calls = 0;
    let seenError: string | null = null;

    const result = await runWithValidationRetry( {
        'generate': async ( attempt, _prevRaw, prevError ) => {
            calls++;

            if ( attempt === 0 ) {
                return makeTreeJson( 'Probability Amplification' );
            }

            seenError = prevError;

            return makeTreeJson( 'Prob. Amplification' );
        },
        'parse': raw => parseAndValidateTechTree( raw )
    } );

    assert.equal( calls, 2 );
    assert.match( seenError ?? '', /25 characters/ );
    assert.equal( result.subtopics[1].name, 'Prob. Amplification' );
} );

test( 'falls back to parseFallback when repair attempts still exceed length limit', async () => {
    let calls = 0;

    const result = await runWithValidationRetry( {
        'maxRepairAttempts': 1,
        'generate': async () => {
            calls++;

            return makeTreeJson( 'Probability Amplification' );
        },
        'parse': raw => parseAndValidateTechTree( raw ),
        'parseFallback': raw => parseAndValidateTechTree( raw, {
            'truncateLongNames': true
        } )
    } );

    assert.equal( calls, 2 );
    assert.equal( result.subtopics[1].name, 'Prob. Amplification' );
} );

test( 'propagates network or API errors immediately without retrying', async () => {
    let calls = 0;

    await assert.rejects(
        () => runWithValidationRetry( {
            'generate': async () => {
                calls++;

                throw new Error( 'Anthropic API request failed (429)' );
            },
            'parse': raw => parseAndValidateTechTree( raw )
        } ),
        /429/
    );
    assert.equal( calls, 1 );
} );
