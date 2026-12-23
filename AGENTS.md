<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Billing math lives only in `src/lib/billing.ts` (pure functions, covered by `src/test/billing.test.ts`). Why: one tested source for the amount shown and the amount saved.
- Data access goes through the browser client with RLS; shared query options live in `src/lib/parking.ts`. Why: access is enforced in the database, not per screen.
- Access is role-based via `user_roles` (`admin`, `funcionario`); people sign in only by picking a fixed entry in `login_users` and typing its password, through the `loginWithPin` server function (`src/lib/login.functions.ts`), which checks the password in the database (`check_login_pin`, with lockout) and issues the session. Why: short passwords must never be checkable from the browser, and nobody outside the fixed list may get an account.
- `login_users` is readable only by signed-in staff; the sign-in screen gets the names through the `list_login_names` database function. Why: signed-out visitors must see names only, never the table.
- Name and role edits of `login_users` go only through the `update_login_user` database function (admin-only, never on oneself), which also syncs `user_roles`. Why: a role change must take effect at once and the last admin cannot demote themselves.
- `login_users` rows (names, roles, password hashes) are data, added outside migrations with hashed passwords. Why: passwords must not be written into the repository.
- Partner clients are rows in `clients`; a stay points to one through `stays.client_id` (null = walk-in). Monthly closing queries overlapping stays, including open ones, and projects only that month's calendar days through `src/lib/billing.ts`, capped at today for an ongoing month; the browser spreadsheet uses the same projection without changing stored exit charges. Why: the screen and Excel must agree without billing future days or repeating another month's days.
- Vehicle photos live in the private `vehicle-photos` bucket and are shown through signed URLs. Why: photos are customer data.
- One open stay per plate is enforced by a partial unique index on `stays` (`exit_at is null`); the entry form only translates the conflict error. Why: two people registering at once must not create a duplicate, which a check in the browser cannot prevent.
