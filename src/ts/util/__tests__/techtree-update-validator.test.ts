import assert from 'node:assert/strict';
import {
    parseAndValidateTechTreeUpdate
} from '../techtree-update-validator.ts';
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

test( 'rejects new subtopic names exceeding 22 chars or containing non-ASCII', () => {
    const tooLong = makeValidUpdate();

    tooLong.newSubtopics[0].name = 'Way Too Long For Tech Tree Node';
    assert.throws(
        () => parseAndValidateTechTreeUpdate( JSON.stringify( tooLong ), existingSubtopics ),
        /3 to 22 characters/
    );

    const nonAscii = makeValidUpdate();

    nonAscii.newSubtopics[0].name = 'Fourier Δ';
    assert.throws(
        () => parseAndValidateTechTreeUpdate( JSON.stringify( nonAscii ), existingSubtopics ),
        /printable ASCII/
    );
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
