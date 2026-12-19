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

- Stack is TanStack Start + Lovable Cloud (the owner accepted this in place of Flask, Node/Socket.IO and MySQL); do not add a separate backend server.
- Orders are written only through database functions (`place_order`, `update_order_status`, `cancel_order`): they keep each order atomic and price it from stored menu prices. Never insert or update `orders`, `queue`, `payments` or `order_items` from app code.
- Live updates use Lovable Cloud realtime on `orders` and `queue`, subscribed once in the signed-in layout (`src/hooks/use-live-updates.ts`), which invalidates the `["orders"]`, `["queue"]` and `["admin"]` query keys.
- Signed-in pages live under `src/routes/_authenticated/` (client-rendered) and read data with the browser client under row-level security; only account management needing the admin client uses server functions.
