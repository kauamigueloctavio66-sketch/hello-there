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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Bingo data
- INAPPI participant access uses an encrypted HTTP-only session and a generated recovery credential; CPF is HMAC-indexed and AES-GCM encrypted in a service-only credentials table. `inappi_participants` retains legacy auth mappings, `inappi_draws` holds independent draws, and `inappi_participations` enforces one entry per participant/draw. Why: one reusable registration with multiple draws and private personal data.
- Reuse `cards` and `game_state`: nullable `participant_id`/`draw_id` preserve legacy rows while new rows belong to a participant and draw; `game_state` has one row per new draw. Why: retain existing history without duplicating game tables.
- Participant joins use a server-verified participant session and service-only transactional RPC; the admin panel uses a server-verified shared password and encrypted HTTP-only session, then privileged server functions call the existing admin RPCs. Why: preserve private participant data and safe draw rules without sending the admin password or privileged credentials to the browser.
- Live sync uses data-free broadcasts for game/card/award changes, for number and round changes; clients refetch through their existing permissions. Why: password-only admins have no participant auth session, and the signal carries no game or personal data. Visual theme remains black and gold with overrides at the end of src/styles.css.

- Prize categories are JSON on the existing draw; award records snapshot card numbers, called numbers, prize and participant name and use draw/round/category/card uniqueness. Why: independent limits and durable history after reset removes current cards.
