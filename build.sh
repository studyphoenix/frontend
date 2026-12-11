#!/bin/bash

read -p "Sentry DSN " sentry

# TODO: Read this stuff from `.env` or stdin

if [[ $sentry != "" ]]; then
    export VITE_SENTRY_DSN=sentry
fi
export VITE_ENABLE_AB_TEST=true
export VITE_TLX_SURVEY_COMPLETION_CODE=demo
export VITE_TLX_SURVEY_URL=https://janishutz.com
export VITE_FINAL_SURVEY_URL=https://janishutz.com
export VITE_GIT_REV=$(git rev-parse HEAD)
VITE_ANTHROPIC_API_KEY=$(cat .api-key) npm run build
