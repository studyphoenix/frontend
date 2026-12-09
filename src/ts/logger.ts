import flaglogr from '@flaglogr/js';
import {
    request
} from '@janishutz/oidc-login-sdk-browser';

/**
 * @param interval - After how many seconds the cached data is sent to the backend. Default: 60
 */
const initTracking = ( interval?: number ) => {
    flaglogr.init( {
        'apiKey': '',
        'backendUrl': request.getBackendURL(),
        'sendCookies': true,
        'loggingEndpoint': '/user/log'
    }, interval ?? 60 );

    window.addEventListener( 'mousemove', ev => {
        flaglogr.log( 'mouse-pos', {
            'x': ev.x,
            'y': ev.y
        } );
    } );
};

const logMouseClick = ( ev: MouseEvent, target: string ) => {
    flaglogr.log( 'mouse-click', {
        'x': ev.x,
        'y': ev.y,
        'target': target
    } );
};

const logSurveyStart = ( id: string ) => {
    flaglogr.log( 'survey-start', id );
};

const logSurveyCompletion = ( id: string ) => {
    flaglogr.log( 'survey-start', id );
};

const logGeneric = flaglogr.log;

export default {
    initTracking,
    logMouseClick,
    logSurveyStart,
    logSurveyCompletion,
    logGeneric
};
