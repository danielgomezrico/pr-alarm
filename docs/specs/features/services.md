# Features of the services

## Traces of failures

- **Id**: `services.traces`
- **What**: Whoever looks for a fault finds each failure in the console of the extension, and a test replaces any service.
- **State**: ready
- **Where**: `src/log/`, `src/core/monitoring.ts`, `src/core/clock.ts`, `src/platform/monitoring.ts`, `src/platform/fan-out.ts`, `src/platform/container.ts`, `src/platform/clock.ts`, `src/wiring/log.ts`
- **Tests**: `tests/platform/services.test.ts` "a monitoring service that fails stops neither the caller nor the others", `tests/platform/messenger.test.ts` "a failure in the background is reported there, and the page gets nothing"
- **Spec**: [Failures go to a list of services, and only the log is on it](../../architecture/layers.md#failures-go-to-a-list-of-services-and-only-the-log-is-on-it)
