import assert from 'node:assert/strict';
import {
    parseAndValidateTechTreeUpdate
} from '../techtree/update-validator.ts';
import test from 'node:test';

const existingSubtopics = [
    {
        'id': 10,
        'name': 'Core Foundations',
        'progress': 100
    },
    {
        'id': 11,
        'name': 'Applied Methods',
        'progress': 40
    }
];
const makeValidUpdate = () => ( {
    'newSubtopics': [
        {
            'tempId': 1,
            'name': 'Special Topics'
        },
        {
            'tempId': 2,
            'name': 'Case Studies'
        }
    ],
    'newEdges': [
        {
            'fromExistingId': 11,
            'toNewTempId': 1
        },
        {
            'fromNewTempId': 1,
            'toNewTempId': 2
        }
    ]
} );

test( 'parses valid append-only update JSON wrapped in markdown fences', () => {
    const raw = `\`\`\`json\n${ JSON.stringify( makeValidUpdate() ) }\n\`\`\``;
    const result = parseAndValidateTechTreeUpdate( raw, existingSubtopics );

    assert.equal( result.newSubtopics.length, 2 );
    assert.equal( result.newEdges.length, 2 );
    assert.equal( result.newEdges[0].fromExistingId, 11 );
    assert.equal( result.newEdges[1].fromNewTempId, 1 );
} );

test( 'accepts empty update when no new branches are needed', () => {
    const result = parseAndValidateTechTreeUpdate(
        JSON.stringify( {
            'newSubtopics': [],
            'newEdges': []
        } ),
        existingSubtopics
    );

    assert.equal( result.newSubtopics.length, 0 );
    assert.equal( result.newEdges.length, 0 );
} );

test( 'rejects new subtopic names that duplicate existing subtopics', () => {
    const bad = makeValidUpdate();

    bad.newSubtopics[0].name = 'applied methods';
    assert.throws(
        () => parseAndValidateTechTreeUpdate( JSON.stringify( bad ), existingSubtopics ),
        /duplicates an existing subtopic name/
    );
} );

test( 'normalizes diacritics and rejects symbol-only names under 3 ASCII chars', () => {
    const normalized = makeValidUpdate();

    normalized.newSubtopics[0].name = 'Borůvka’s Algorithm';
    const parsed = parseAndValidateTechTreeUpdate( JSON.stringify( normalized ), existingSubtopics );

    assert.equal( parsed.newSubtopics[0].name, 'Boruvka\'s Algorithm' );

    const symbolsOnly = makeValidUpdate();

    symbolsOnly.newSubtopics[0].name = 'ΔΩ';
    assert.throws(
        () => parseAndValidateTechTreeUpdate( JSON.stringify( symbolsOnly ), existingSubtopics ),
        /must be 3 to 22 characters/
    );
} );

test( 'rejects overlong names by default and shortens cleanly when truncateLongNames is enabled', () => {
    const tooLong = makeValidUpdate();

    tooLong.newSubtopics[0].name = 'Probability Amplification';
    assert.throws(
        () => parseAndValidateTechTreeUpdate( JSON.stringify( tooLong ), existingSubtopics ),
        /25 characters \(must be 3 to 22 characters\)/
    );

    const truncated = parseAndValidateTechTreeUpdate(
        JSON.stringify( tooLong ),
        existingSubtopics,
        {
            'truncateLongNames': true
        }
    );

    assert.equal( truncated.newSubtopics[0].name, 'Prob. Amplification' );
} );

test( 'silently deduplicates duplicate edges', () => {
    const dup = makeValidUpdate();

    dup.newEdges.push( {
        'fromExistingId': 11,
        'toNewTempId': 1
    } );
    const parsed = parseAndValidateTechTreeUpdate( JSON.stringify( dup ), existingSubtopics );

    assert.equal( parsed.newEdges.length, 2 );
} );

test( 'rejects edges attempting to target an existing subtopic', () => {
    const bad = {
        'newSubtopics': makeValidUpdate().newSubtopics,
        'newEdges': [ {
            'fromNewTempId': 1,
            'toExistingId': 10,
            'toNewTempId': 2
        } ]
    };

    assert.throws(
        () => parseAndValidateTechTreeUpdate( JSON.stringify( bad ), existingSubtopics ),
        /cannot target existing subtopics/
    );
} );

test( 'rejects unknown fromExistingId or edges with ambiguous sources', () => {
    const unknownParent = makeValidUpdate();

    unknownParent.newEdges[0].fromExistingId = 999;
    assert.throws(
        () => parseAndValidateTechTreeUpdate( JSON.stringify( unknownParent ), existingSubtopics ),
        /unknown existing subtopic id/
    );

    const bothSources = {
        'newSubtopics': makeValidUpdate().newSubtopics,
        'newEdges': [ {
            'fromExistingId': 10,
            'fromNewTempId': 1,
            'toNewTempId': 2
        } ]
    };

    assert.throws(
        () => parseAndValidateTechTreeUpdate( JSON.stringify( bothSources ), existingSubtopics ),
        /exactly one of fromExistingId or fromNewTempId/
    );
} );

test( 'rejects cycles among new nodes and disconnected new subtopics', () => {
    const cyclic = {
        'newSubtopics': makeValidUpdate().newSubtopics,
        'newEdges': [
            {
                'fromExistingId': 11,
                'toNewTempId': 1
            },
            {
                'fromNewTempId': 1,
                'toNewTempId': 2
            },
            {
                'fromNewTempId': 2,
                'toNewTempId': 1
            }
        ]
    };

    assert.throws(
        () => parseAndValidateTechTreeUpdate( JSON.stringify( cyclic ), existingSubtopics ),
        /cannot contain cycles/
    );

    const disconnected = {
        'newSubtopics': makeValidUpdate().newSubtopics,
        'newEdges': [ {
            'fromNewTempId': 1,
            'toNewTempId': 2
        } ]
    };

    assert.throws(
        () => parseAndValidateTechTreeUpdate( JSON.stringify( disconnected ), existingSubtopics ),
        /must attach to the existing tech tree/
    );
} );
