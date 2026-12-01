import type { Event } from '@sentry/node';
export declare function scrubSentryEvent<T extends Event>(event: T): T;
