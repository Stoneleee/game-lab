# Proposed Game Lab lobby entry

This is a **draft only**. Do not edit the live repo until Stone approves a deploy.

The public lobby at https://stoneleee.github.io/game-lab/ is a catalog driven by `games.json`. Cards are rendered from `{slug, name, desc, emoji, cat}`. The slug `asset-lab` does not appear in the current public list and is not in the reserved-slug list.

Suggested new object to **append** to `games.json` (do not overwrite existing entries):

```json
{
  "slug": "asset-lab",
  "name": "Asset Lab · 素材库",
  "desc": "Curated CC0 game asset packs from official Kenney pages, with previews, licenses, and credits. Not a playable game — a reusable art library.",
  "emoji": "🎨",
  "cat": "素材库"
}
```

Equivalent HTML card if a static exception is ever needed (the live lobby is JSON-driven, so the JSON object above is the real change):

```html
<a class="card" href="asset-lab/">
  <span class="e">🎨</span>
  <span class="t">
    <div class="n">Asset Lab · 素材库<span class="tag">素材库</span></div>
    <div class="d">Curated CC0 game asset packs from official Kenney pages, with previews, licenses, and credits. Not a playable game — a reusable art library.</div>
  </span>
  <span class="go">打开 →</span>
</a>
```

Notes:

- After copy, the gallery should live at `02-产品与增长/games/game-lab/asset-lab/` so GitHub Pages serves it at `/game-lab/asset-lab/`. All gallery links are relative and already assume that subpath (the header “← Game Lab” link is `../`).
- The current lobby CTA label is “开玩 →” for every card. Asset Lab is a library, not a game. Either keep the generic CTA or later special-case this slug / the `素材库` category so the button can say “打开 →”.
- Do not reuse or replace any existing game slug.
