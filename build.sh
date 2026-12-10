#!/bin/bash

source .env
read -p "Sentry DSN " VITE_SENTRY_DSN
export VITE_ENABLE_AB_TEST=true
npm run build
