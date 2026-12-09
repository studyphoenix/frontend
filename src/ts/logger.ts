import flaglogr from '@flaglogr/js';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';

let cursorTrackingTimeout = 250;
let trackingInitialized = false;

const logIfEnabled = ( name: string, payload: number | string | object | boolean ) => {
    if ( !trackingInitialized ) {
        return;
    }

    flaglogr.log( name, payload );
};

const describeClickTarget = ( target: EventTarget | null ): string => {
    if ( !( target instanceof HTMLElement ) ) {
        return 'unknown';
    }

    const trackedEl = target.closest( '[data-track], button, a, [role="button"]' ) as HTMLElement | null;
    const el = trackedEl ?? target;
    const explicit = el.dataset.track ?? el.getAttribute( 'aria-label' );

    if ( explicit ) {
        return explicit.slice( 0, 60 );
    }

    const text = el.textContent?.trim().replace( /\s+/g, ' ' ) ?? '';

    return `${ el.tagName.toLowerCase() }:${ text.slice( 0, 40 ) }`;
};

/**
 * @param cursorTrackingInterval - After how many miliseconds the cursor position is stored again. Default: 250
 * @param interval - After how many seconds the cached data is sent to the backend. Default: 60
 */
const initTracking = ( cursorTrackingInterval?: number, interval?: number ) => {
    if ( cursorTrackingInterval ) {
        cursorTrackingTimeout = cursorTrackingInterval;
    }

    flaglogr.init( {
        'apiKey': '',
        'backendUrl': request.getBackendURL(),
        'sendCookies': true,
        'loggingEndpoint': '/user/log'
    }, interval ?? 60 );

    if ( trackingInitialized ) {
        return;
    }

    trackingInitialized = true;

    logIfEnabled( 'viewport', {
        'w': window.innerWidth,
        'h': window.innerHeight
    } );

    let lastEventTimestamp = new Date().getTime();

    window.addEventListener( 'mousemove', ev => {
        if ( new Date().getTime() - lastEventTimestamp > cursorTrackingTimeout ) {
            lastEventTimestamp = new Date().getTime();
            logIfEnabled( 'mouse-pos', {
                'x': ev.x,
                'y': ev.y
            } );
        }
    } );

    window.addEventListener( 'click', ev => {
        logMouseClick( ev, describeClickTarget( ev.target ) );
    } );
};

const logMouseClick = ( ev: MouseEvent, target: string ) => {
    logIfEnabled( 'mouse-click', {
        'x': ev.x,
        'y': ev.y,
        'target': target
    } );
};

const logSurveyStart = ( id: string ) => {
    logIfEnabled( 'survey-start', id );
};

const logSurveyCompletion = ( id: string ) => {
    logIfEnabled( 'survey-end', id );
};

const logFeatureUsage = ( featureName: string ) => {
    logIfEnabled( 'feature-usage', featureName );
};

const logUserSelectedCorrectItem = ( id: string ) => {
    logIfEnabled( 'correct-selection', id );
};

/**
 * Log that the user used AI here. Preferrably use the logAIChatUsage function, as it will provide more details
 * @param feature - The feature it was used for
 */
const logAIUsage = ( feature: string ) => {
    logIfEnabled( 'ai-usage', feature );
};

/**
 * Computes stats about the request and response.
 * Doesn't actually put the request or response into the log, but only some stats about them
 * @param request - The prompt sent to the LLM
 * @param response - The LLM response
 * @param feature - The feature this was used for
 * @param backendId - the id of the chat message on the backend
 */
const logAIChatUsage = ( request: string, response: string, feature: string, backendId: number ) => {
    logIfEnabled( 'ai-details', {
        'req-len': request.length,
        'req-words': request.split( ' ' ).length,
        'res-len': response.length,
        'res-words': response.split( ' ' ).length,
        'feat': feature,
        'id': backendId
    } );
};

const logCreated = ( kind: string, backendId: number ) => {
    logIfEnabled( 'created-' + kind, backendId );
};

const logUpdated = ( kind: string, backendId: number ) => {
    logIfEnabled( 'updated-' + kind, backendId );
};

const logDeleted = ( kind: string, backendId: number ) => {
    logIfEnabled( 'deleted-' + kind, backendId );
};

const logAssociated = ( kind: string, parent: number, children: number[] ) => {
    logIfEnabled( 'associated-' + kind, {
        'p': parent,
        'c': children
    } );
};

const logDeassociated = ( kind: string, parent: number, children: number[] ) => {
    logIfEnabled( 'deassociated-' + kind, {
        'p': parent,
        'c': children
    } );
};

const logPageView = ( name: string, path: string ) => {
    logIfEnabled( 'page-view', {
        'name': name,
        'path': path
    } );
};

const logTaskEvent = ( phase: 'start' | 'complete', variant: string, taskId: string ) => {
    logIfEnabled( 'task-' + phase, {
        'variant': variant,
        'taskId': taskId
    } );
};

const logSubtopicOpened = ( variant: 'tech-tree' | 'naive-list', subtopicId: number ) => {
    logIfEnabled( 'subtopic-opened', {
        'variant': variant,
        'id': subtopicId
    } );
};

const logGeneric = ( name: string, payload: number | string | object | boolean ) => {
    logIfEnabled( name, payload );
};

export default {
    initTracking,
    logMouseClick,
    logUserSelectedCorrectItem,
    logSurveyStart,
    logSurveyCompletion,
    logFeatureUsage,
    logAIUsage,
    logAIChatUsage,
    logCreated,
    logUpdated,
    logDeleted,
    logAssociated,
    logDeassociated,
    logPageView,
    logTaskEvent,
    logSubtopicOpened,
    logGeneric
};
