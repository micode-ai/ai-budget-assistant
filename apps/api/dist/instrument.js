"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const Sentry = require("@sentry/node");
const sentry_scrub_1 = require("./common/sentry/sentry-scrub");
const dsn = process.env.SENTRY_DSN;
if (dsn) {
    Sentry.init({
        dsn,
        environment: process.env.NODE_ENV || 'production',
        tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 0,
        release: process.env.GIT_SHA,
        beforeSend: (event) => (0, sentry_scrub_1.scrubSentryEvent)(event),
        beforeSendTransaction: (event) => (0, sentry_scrub_1.scrubSentryEvent)(event),
    });
}
//# sourceMappingURL=instrument.js.map