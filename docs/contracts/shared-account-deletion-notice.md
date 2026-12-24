# Contract: shared account deletion notice

## API

### `AccountContextGuard`
| Case | Result |
|---|---|
| `X-Account-Id` names a deleted account | `403 { code: 'ACCOUNT_DELETED' }` |
| No header, default account deleted | another live membership (own first) is used |
| No header, no live membership | `403 { code: 'ACCOUNT_DELETED' }` |

### `AccountNoticeService` (`modules/accounts`)
`notify(event: 'deleted' | 'restored', accountId, actorId, deletedAt?): Promise<void>`
- Recipients: every member except the actor.
- One push (`account_deleted` / `account_restored`, `data.accountId`) and one e-mail each, in `user.language`.
- A failure for one member does not stop the others. The caller fires and forgets.
- Sent only when the call changed the state: a repeated delete or restore sends nothing.

### `GET /accounts/removed` (JWT only)
Accounts deleted within the restore window where the caller is a member but not the owner:
`{ id, name, ownerName, restorableUntil }[]`.

Also closed for a deleted account: transfers in or out, moving an expense into it, All Accounts,
wallet summaries, context hints.

## Mobile
- Queued creates and deletes are sent with the row's account id; `ACCOUNT_DELETED` keeps them queued.
- `http-client`: a response with `code === 'ACCOUNT_DELETED'` calls `accountDeletedHandler()`.
- `accountStore.loadAccountsFromServer`: when the selected account is gone from the server list and is in
  `GET /accounts/removed`, sets `deletedAccountNotice: { name, ownerName, restorableUntil } | null`.
- `useDeletedAccountNotice()` (root layout): shows the notice once, reloads categories, clears it.
- `confirmDeleteAccount`: adds the number of other members when `GET /accounts/:id/members` answers;
  says nothing about members when it fails.
