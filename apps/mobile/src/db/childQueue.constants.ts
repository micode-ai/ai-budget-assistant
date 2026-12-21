/**
 * The child-cost entries of the device `sync_queue` (ABA-747). A pure module, apart from
 * `childRepository`, so a test that mocks the repository still gets the real values.
 */
export const CHILD_QUEUE_TYPES_SQL = "('child', 'expense_child', 'expense_item_child')";

/** A queued child-cost change rejected this many times is dropped by the drain (childSync). */
export const CHILD_QUEUE_MAX_ATTEMPTS = 10;
