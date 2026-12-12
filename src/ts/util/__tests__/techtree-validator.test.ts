import {
    parseAndValidateTechTree,
    toBulkCreatePayload
} from '../techtree/create-validator.ts';
import assert from 'node:assert/strict';
import test from 'node:test';

const makeValidTree = () => ( {
    'subject': 'Linear Algebra',
    'subtopics': [
        {
            'id': 0,
            'name': 'Vectors & Spaces',
            'layer': 0
        },
        {
            'id': 1,
            'name': 'Matrices & Rank',
            'layer': 1
        },
        {
            'id': 2,
            'name': 'Linear Maps',
            'layer': 1
        },
        {
            'id': 3,
            'name': 'Determinants',
            'layer': 2
        },
        {
            'id': 4,
            'name': 'Eigenvalues',
            'layer': 2
        },
        {
            'id': 5,
            'name': 'Diagonalization',
            'layer': 3
        }
    ],
    'edges': [
        {
            'from': 0,
            'to': 1
        },
        {
            'from': 0,
            'to': 2
        },
        {
            'from': 1,
            'to': 3
        },
        {
            'from': 2,
            'to': 4
        },
        {
            'from': 3,
            'to': 5
        },
        {
            'from': 4,
            'to': 5
        }
    ]
} );

test( 'parses valid JSON wrapped in markdown fences and remaps tempIds to 1-based', () => {
    const raw = `Here is the graph:\n\`\`\`json\n${ JSON.stringify( makeValidTree() ) }\n\`\`\`\nDone.`;
    const tree = parseAndValidateTechTree( raw );

    assert.equal( tree.subtopics.length, 6 );
    assert.equal( tree.edges.length, 6 );

    const payload = toBulkCreatePayload( 42, tree );

    assert.equal( payload.subjectId, 42 );
    assert.deepEqual(
        payload.subtopics.map( st => st.tempId ),
        [
            1,
            2,
            3,
            4,
            5,
            6
        ]
    );
    assert.equal( payload.edges[0].from, 1 );
    assert.equal( payload.edges[0].to, 2 );
} );

test( 'extracts JSON surrounded by prose without fences', () => {
    const raw = `Sure, here is the JSON:\n${ JSON.stringify( makeValidTree() ) }\nHope this helps!`;
    const tree = parseAndValidateTechTree( raw );

    assert.equal( tree.subtopics.length, 6 );
} );

test( 'normalizes diacritics and smart punctuation to printable ASCII', () => {
    const treeInput = makeValidTree();

    treeInput.subtopics[1].name = 'Borůvka’s Algorithm';
    treeInput.subtopics[2].name = 'Graph – Trees';

    const parsed = parseAndValidateTechTree( JSON.stringify( treeInput ) );

    assert.equal( parsed.subtopics[1].name, 'Boruvka\'s Algorithm' );
    assert.equal( parsed.subtopics[2].name, 'Graph - Trees' );
} );

test( 'rejects symbol-only subtopic names that become shorter than 3 ASCII characters', () => {
    const bad = makeValidTree();

    bad.subtopics[1].name = 'ΔΩ';
    assert.throws(
        () => parseAndValidateTechTree( JSON.stringify( bad ) ),
        /must be 3 to 22 characters/
    );
} );

test( 'rejects overlong names by default and shortens them cleanly when truncateLongNames is enabled', () => {
    const overlong = makeValidTree();

    overlong.subtopics[1].name = 'Probability Amplification';
    assert.throws(
        () => parseAndValidateTechTree( JSON.stringify( overlong ) ),
        /25 characters \(must be 3 to 22 characters\)/
    );

    const truncated = parseAndValidateTechTree( JSON.stringify( overlong ), {
        'truncateLongNames': true
    } );

    assert.equal( truncated.subtopics[1].name, 'Prob. Amplification' );
    assert.ok( truncated.subtopics[1].name.length <= 22 );
} );

test( 'accepts cross-layer edges, strips transitive shortcuts and recomputes contiguous layers', () => {
    const graph = {
        'subject': 'Algorithms',
        'subtopics': [
            {
                'id': 1,
                'name': 'Asymptotics',
                'layer': 0
            },
            {
                'id': 2,
                'name': 'Graph Basics',
                'layer': 1
            },
            {
                'id': 3,
                'name': 'Greedy Choice',
                'layer': 1
            },
            {
                'id': 4,
                'name': 'Shortest Paths',
                'layer': 2
            },
            {
                'id': 5,
                'name': 'Spanning Trees',
                'layer': 3
            },
            {
                'id': 6,
                'name': 'Network Flows',
                'layer': 3
            }
        ],
        'edges': [
            {
                'from': 1,
                'to': 2
            },
            {
                'from': 1,
                'to': 3
            },
            {
                'from': 2,
                'to': 4
            },
            {
                'from': 1,
                'to': 4
            },
            {
                'from': 4,
                'to': 5
            },
            {
                'from': 3,
                'to': 6
            },
            {
                'from': 1,
                'to': 6
            }
        ]
    };
    const parsed = parseAndValidateTechTree( JSON.stringify( graph ) );
    const edgeKeys = parsed.edges.map( e => `${ e.from }->${ e.to }` );

    assert.ok( !edgeKeys.includes( '1->4' ), 'transitive shortcut 1->4 should be stripped' );
    assert.ok( !edgeKeys.includes( '1->6' ), 'transitive shortcut 1->6 should be stripped' );
    assert.ok( edgeKeys.includes( '3->6' ), 'direct edge 3->6 should be preserved' );

    const directCrossLayer = {
        'subject': 'Databases',
        'subtopics': [
            {
                'id': 1,
                'name': 'Relational Model',
                'layer': 0
            },
            {
                'id': 2,
                'name': 'SQL Queries',
                'layer': 1
            },
            {
                'id': 3,
                'name': 'Query Planning',
                'layer': 2
            },
            {
                'id': 4,
                'name': 'Transactions',
                'layer': 1
            },
            {
                'id': 6,
                'name': 'Recovery Logs',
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
                'from': 1,
                'to': 4
            },
            {
                'from': 4,
                'to': 6
            },
            {
                'from': 1,
                'to': 6
            }
        ]
    };

    directCrossLayer.edges = directCrossLayer.edges.filter( e => !( e.from === 1 && e.to === 6 ) );
    directCrossLayer.edges.push( {
        'from': 3,
        'to': 6
    } );

    const crossParsed = parseAndValidateTechTree( JSON.stringify( directCrossLayer ) );
    const layerById = new Map( crossParsed.subtopics.map( st => [
        st.id,
        st.layer
    ] ) );

    assert.equal( layerById.get( 1 ), 0 );
    assert.equal( layerById.get( 4 ), 1 );
    assert.equal( layerById.get( 6 ), 3 );
    assert.ok( crossParsed.edges.some( e => e.from === 4 && e.to === 6 ) );
} );

test( 'silently deduplicates duplicate edges', () => {
    const dup = makeValidTree();

    dup.edges.push( {
        'from': 0,
        'to': 1
    } );

    const parsed = parseAndValidateTechTree( JSON.stringify( dup ) );

    assert.equal( parsed.edges.length, 6 );
} );

test( 'rejects cyclic edges and self-loops', () => {
    const cyclic = makeValidTree();

    cyclic.edges.push( {
        'from': 5,
        'to': 0
    } );
    assert.throws(
        () => parseAndValidateTechTree( JSON.stringify( cyclic ) ),
        /cannot contain cycles/
    );

    const selfLoop = makeValidTree();

    selfLoop.edges.push( {
        'from': 2,
        'to': 2
    } );
    assert.throws(
        () => parseAndValidateTechTree( JSON.stringify( selfLoop ) ),
        /Self-loop/
    );
} );

test( 'rejects fewer than 4 subtopics', () => {
    const bad = makeValidTree();

    bad.subtopics = bad.subtopics.slice( 0, 3 );
    bad.edges = bad.edges.slice( 0, 2 );
    assert.throws(
        () => parseAndValidateTechTree( JSON.stringify( bad ) ),
        /Expected 4 to 14 subtopics/
    );
} );
