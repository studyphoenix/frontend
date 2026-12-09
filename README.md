# frontend
> [!NOTE]
> This repo has strict code quality controls in place that will automatically block your PR if they don't pass.
> What this means: You may need to fix some of the issues that the automatic code style review brings up (most are auto-fixed though).

> [!WARNING]
> Before you get started, I ***STRONGLY*** recommend you read through this readme carefully.

## Development Guide
See [here](https://studyphoenix.github.io/guide)


## Deployment
If you wish to use Sentry in the frontend, you need to build the container yourself.

For that, create a `.env` file with the following contents, if you want automated Sourcemap uploads:
```env
SENTRY_URL=<url to sentry>
SENTRY_AUTH_TOKEN=<sentry auth token>
SENTRY_PROJ=<sentry project name>
SENTRY_ORG=<sentry organization>
```

then build the frontend using the `build.sh` script and provide the sentry DSN for the `vue` application to use
