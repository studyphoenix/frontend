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


### Environment variables for the build
- `VITE_TLX_SURVEY_COMPLETION_CODE=<the code>` to define the code to be entered upon completing the TLX survey
- `VITE_TLX_SURVEY_URL=<url to the survey>` to define the TLX survey
- `VITE_ENABLE_AB_TEST=true` to allow A/B testing
- `VITE_FINALSURVEY_URL=<url to the survey>` to enable and link the final survey
- `VITE_ANTHROPIC_API_KEY=<api key>` to enable the AI integration
- `VITE_SENTRY_DSN=<dsn>` to enable sentry for bug tracking
