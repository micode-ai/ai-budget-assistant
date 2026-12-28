/**
 * The tag and project entries of the device `sync_queue`. A pure module, apart from
 * `entityQueueRepository`, so a test that mocks the repository still gets the real values.
 */
export const ENTITY_QUEUE_TYPES_SQL = "('tag', 'project')";

/** A queued change the server rejected this many times is dropped by the drain. */
export const ENTITY_QUEUE_MAX_ATTEMPTS = 10;
