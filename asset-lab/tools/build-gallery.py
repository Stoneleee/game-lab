#!/usr/bin/env python3
"""Generate inventory files and the static Asset Lab gallery. Local prep only."""
from __future__ import annotations

import html
import json
import urllib.parse
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path("/workspace/games/asset-lab")
PACKS = ROOT / "packs"
PREVIEWS = ROOT / "previews"

IMAGE_EXT = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp"}
AUDIO_EXT = {".ogg", ".wav", ".mp3", ".flac", ".m4a"}
FONT_EXT = {".ttf", ".otf", ".woff", ".woff2", ".fnt"}
VEC_EXT = {".svg", ".ai", ".eps"}
DOC_LIKE = {".txt", ".md", ".url", ".xml", ".tsx", ".tmx"}

PIXEL_SLUGS = {"pixel-plats", "tiny-dungeon", "tiny-town", "urban-rpg", "bit-plats", "pixel-ui"}


# Display order
ORDER = [
    "new-plats",
    "pixel-plats",
    "bit-plats",
    "tiny-dungeon",
    "tiny-town",
    "urban-rpg",
    "space-shots",
    "toon-cast",
    "ui-kit",
    "pixel-ui",
    "board-icons",
    "vfx-burst",
    "ui-sfx",
    "jingle-box",
]

META = {
    "new-plats": {
        "display_name": "New Platformer Pack",
        "category": "tiles-platforms",
        "category_label": "Tiles & platforms",
        "official_source_url": "https://kenney.nl/assets/new-platformer-pack",
        "original_pack_name": "New Platformer Pack",
        "description": "A complete modern platformer set: tiles, characters, enemies, backgrounds, vectors, spritesheets, and a handful of action sounds.",
        "contains": ["tiles", "characters", "enemies", "backgrounds", "spritesheets", "vectors", "audio"],
        "cover": "Preview (Tiles).png",
    },
    "pixel-plats": {
        "display_name": "Pixel Platformer",
        "category": "tiles-platforms",
        "category_label": "Tiles & platforms",
        "official_source_url": "https://kenney.nl/assets/pixel-platformer",
        "original_pack_name": "Pixel Platformer",
        "description": "Compact 18×18 pixel platformer tiles with characters, backgrounds, tilesheets, and Tiled / Construct 3 project files.",
        "contains": ["tiles", "characters", "backgrounds", "tilesheets", "tiled-maps"],
        "cover": "Preview.png",
    },
    "bit-plats": {
        "display_name": "1-Bit Platformer Pack",
        "category": "tiles-platforms",
        "category_label": "Tiles & platforms",
        "official_source_url": "https://kenney.nl/assets/1-bit-platformer-pack",
        "original_pack_name": "1-Bit Platformer Pack",
        "description": "A 16×16 one-bit platformer tileset with default and transparent variants plus tilesheets.",
        "contains": ["tiles", "tilesheets"],
        "cover": "Preview.png",
    },
    "tiny-dungeon": {
        "display_name": "Tiny Dungeon",
        "category": "tiles-characters",
        "category_label": "Pixel worlds",
        "official_source_url": "https://kenney.nl/assets/tiny-dungeon",
        "original_pack_name": "Tiny Dungeon",
        "description": "A cohesive 16×16 dungeon / roguelike set: floors, walls, props, characters, and Tiled map files.",
        "contains": ["tiles", "characters", "props", "tilesheets", "tiled-maps"],
        "cover": "Preview.png",
    },
    "tiny-town": {
        "display_name": "Tiny Town",
        "category": "tiles-maps",
        "category_label": "Pixel worlds",
        "official_source_url": "https://kenney.nl/assets/tiny-town",
        "original_pack_name": "Tiny Town",
        "description": "A 16×16 town and overworld companion set to Tiny Dungeon, with tiles and tilesheets.",
        "contains": ["tiles", "tilesheets"],
        "cover": "Preview.png",
    },
    "urban-rpg": {
        "display_name": "RPG Urban Pack",
        "category": "tiles-characters",
        "category_label": "Pixel worlds",
        "official_source_url": "https://kenney.nl/assets/rpg-urban-pack",
        "original_pack_name": "RPG Urban Pack",
        "description": "A 16×16 urban RPG tileset covering city streets, buildings, props, and characters.",
        "contains": ["tiles", "characters", "props", "tilesheets"],
        "cover": "Preview.png",
    },
    "space-shots": {
        "display_name": "Space Shooter Remastered",
        "category": "complete-set",
        "category_label": "Complete set",
        "official_source_url": "https://kenney.nl/assets/space-shooter-remastered",
        "original_pack_name": "Space Shooter Remastered",
        "description": "A complete space-shooter kit: ships, enemies, lasers, meteors, power-ups, UI, backgrounds, fonts, and sounds.",
        "contains": ["sprites", "ships", "enemies", "effects", "ui", "backgrounds", "fonts", "audio", "spritesheets", "vectors"],
        "cover": "preview.png",
    },
    "toon-cast": {
        "display_name": "Toon Characters",
        "category": "characters",
        "category_label": "Characters",
        "official_source_url": "https://kenney.nl/assets/toon-characters",
        "original_pack_name": "Toon Characters",
        "description": "Six toon characters (adventurers, townspeople, robot, and zombie) with many poses, body parts, tilesheets, and vectors.",
        "contains": ["characters", "poses", "body-parts", "tilesheets", "vectors"],
        "cover": "Preview.png",
    },
    "ui-kit": {
        "display_name": "UI Pack",
        "category": "ui",
        "category_label": "UI",
        "official_source_url": "https://kenney.nl/assets/ui-pack",
        "original_pack_name": "UI Pack",
        "description": "A full interface kit: buttons, panels, and extras in five colorways, plus vectors, fonts, and UI sounds.",
        "contains": ["ui", "buttons", "panels", "fonts", "vectors", "audio"],
        "cover": "Preview.png",
    },
    "pixel-ui": {
        "display_name": "UI Pack – Pixel Adventure",
        "category": "ui",
        "category_label": "UI",
        "official_source_url": "https://kenney.nl/assets/ui-pack-pixel-adventure",
        "original_pack_name": "UI Pack - Pixel Adventure",
        "description": "Pixel-art adventure UI: buttons, panels, sliders, and other interface tiles in large and small sizes, plus tilesheets.",
        "contains": ["ui", "buttons", "panels", "tilesheets"],
        "cover": "Preview.png",
    },
    "board-icons": {
        "display_name": "Board Game Icons",
        "category": "icons",
        "category_label": "Icons",
        "official_source_url": "https://kenney.nl/assets/board-game-icons",
        "original_pack_name": "Board Game Icons",
        "description": "250 board-game icons in 64px and 128px PNG, plus SVG vectors and a tilesheet.",
        "contains": ["icons", "vectors", "tilesheets"],
        "cover": "Preview.png",
    },
    "vfx-burst": {
        "display_name": "Particle Pack",
        "category": "particles",
        "category_label": "Particles",
        "official_source_url": "https://kenney.nl/assets/particle-pack",
        "original_pack_name": "Particle Pack",
        "description": "Particle and VFX textures (transparent and black-background versions, plus rotated variants) and a Unity sample package.",
        "contains": ["particles", "vfx"],
        "cover": "Preview.png",
        "extra_credits": "The included license also thanks Indigo Ray, Craig Nisbet, Zoltan Erdokovy, Heliagon, ThreeDee, Killst4r, and Tim2501 for filter templates.",
    },
    "ui-sfx": {
        "display_name": "Interface Sounds",
        "category": "audio",
        "category_label": "Audio",
        "official_source_url": "https://kenney.nl/assets/interface-sounds",
        "original_pack_name": "Interface Sounds",
        "description": "100 interface sound effects (clicks, confirms, opens, closes, and more) in OGG format.",
        "contains": ["audio", "ui-sounds"],
        "cover_external": "previews/ui-sfx.png",
        "cover_source": "https://kenney.nl/media/pages/assets/interface-sounds/428fc5f14c-1677589445/preview_interface.png",
    },
    "jingle-box": {
        "display_name": "Music Jingles",
        "category": "audio",
        "category_label": "Audio",
        "official_source_url": "https://kenney.nl/assets/music-jingles",
        "original_pack_name": "Music Jingles",
        "description": "85 short music jingles in five styles (8-bit, hit, pizzicato, sax, and steel), plus a preview loop.",
        "contains": ["audio", "music"],
        "cover_external": "previews/jingle-box.png",
        "cover_source": "https://kenney.nl/media/pages/assets/music-jingles/ef8668e122-1677590390/preview-5.png",
    },
}

LICENSE_NAME = "CC0 1.0 Universal"
LICENSE_URL = "https://creativecommons.org/publicdomain/zero/1.0/"
PUBLISHER = "Kenney"
PUBLISHER_URL = "https://kenney.nl"
DOWNLOADED = "2026-12-02"


def human_size(n: int) -> str:
    if n < 1024:
        return f"{n} B"
    if n < 1024 * 1024:
        return f"{n / 1024:.1f} KB"
    return f"{n / 1024 / 1024:.2f} MB"


def rel_url(path: Path) -> str:
    return urllib.parse.quote(path.as_posix())


def find_license(pack: Path) -> Path | None:
    hits = [p for p in pack.iterdir() if p.is_file() and "license" in p.name.lower()]
    if hits:
        return hits[0]
    deep = [p for p in pack.rglob("*") if p.is_file() and "license" in p.name.lower()]
    return deep[0] if deep else None


def collect_files(pack: Path) -> list[Path]:
    return [p for p in pack.rglob("*") if p.is_file()]


def ext_counts(files: list[Path]) -> dict[str, int]:
    c = Counter((p.suffix.lower() or "<none>") for p in files)
    return dict(sorted(c.items(), key=lambda kv: (-kv[1], kv[0])))


def attribution(display: str, source: str) -> str:
    return (
        f"{display} by Kenney ({source}). "
        f"Licensed under CC0 1.0 Universal ({LICENSE_URL}). "
        "Attribution is not required; credit is given anyway."
    )


def is_hero_name(name: str) -> bool:
    n = name.lower()
    return n.startswith("preview") or n.startswith("sample")


def skip_sample(rel: str, pack_slug: str) -> bool:
    low = rel.lower()
    if any(k in low for k in ("tilesheet", "spritesheet", "tilemap", "unity samples", ".unitypackage")):
        return True
    if "black background" in low:
        return True
    if "double (128px)" in low:
        return True
    if "/default/" in low and pack_slug == "bit-plats":
        return True
    if "/rotated/" in low:
        return True
    if "poses hd" in low or "/parts hd/" in low or "\\parts hd\\" in low:
        return True
    if "/vector/" in low:
        return True
    if "/parts/" in low and pack_slug == "toon-cast":
        return True
    return False


def is_sheet(rel: str) -> bool:
    low = rel.lower()
    return any(k in low for k in ("tilesheet", "spritesheet", "tilemap")) and Path(rel).suffix.lower() in IMAGE_EXT


def pick_images(pack: Path, slug: str, limit: int = 36) -> tuple[list[Path], list[Path]]:
    heroes: list[Path] = []
    samples: list[Path] = []
    sheets: list[Path] = []
    for f in pack.rglob("*"):
        if not f.is_file() or f.suffix.lower() not in IMAGE_EXT:
            continue
        rel = f.relative_to(pack).as_posix()
        if f.parent == pack and is_hero_name(f.name):
            heroes.append(f)
        elif is_sheet(rel):
            sheets.append(f)
        elif not skip_sample(rel, slug):
            samples.append(f)

    def sort_key(p: Path):
        return p.relative_to(pack).as_posix().lower()

    heroes = sorted(heroes, key=sort_key)
    sheets = sorted(sheets, key=sort_key)

    # Round-robin across immediate parent folders for variety
    groups: dict[str, list[Path]] = defaultdict(list)
    for p in sorted(samples, key=sort_key):
        groups[p.parent.as_posix()].append(p)
    picked: list[Path] = []
    # For toon-cast, prefer a few named poses per character
    if slug == "toon-cast":
        prefer = ("idle.png", "walk.png", "jump.png", "attack0.png", "cheer0.png", "hit.png")
        for folder, files in groups.items():
            chosen = []
            for f in files:
                if any(f.name.lower().endswith(sfx) for sfx in prefer):
                    chosen.append(f)
            picked.extend(chosen[:4])
        if len(picked) < limit:
            for files in groups.values():
                for f in files:
                    if f not in picked:
                        picked.append(f)
                    if len(picked) >= limit:
                        break
                if len(picked) >= limit:
                    break
    else:
        buckets = [lst[:] for lst in groups.values()]
        while buckets and len(picked) < limit:
            next_buckets = []
            for lst in buckets:
                if lst:
                    picked.append(lst.pop(0))
                    if lst:
                        next_buckets.append(lst)
                if len(picked) >= limit:
                    break
            buckets = next_buckets

    # A few sheets, not all
    sheet_pick = sheets[:4]
    return heroes, picked[:limit], sheet_pick


def folder_tree_html(pack: Path) -> str:
    def describe(dirpath: Path) -> str:
        entries = sorted(dirpath.iterdir(), key=lambda p: (p.is_file(), p.name.lower()))
        dirs = [p for p in entries if p.is_dir()]
        files = [p for p in entries if p.is_file()]
        parts = ["<ul>"]
        for d in dirs:
            n = sum(1 for x in d.rglob("*") if x.is_file())
            parts.append(
                f'<li><span class="dir">{html.escape(d.name)}/</span> '
                f'<span class="sum">({n} files)</span>{describe(d)}</li>'
            )
        if files:
            exts = Counter((f.suffix.lower() or "<none>") for f in files)
            if len(files) > 24:
                summary = ", ".join(f"{n} {ext}" for ext, n in exts.most_common())
                parts.append(f'<li><span class="sum">{len(files)} files: {html.escape(summary)}</span></li>')
            else:
                for f in files:
                    parts.append(
                        f'<li>{html.escape(f.name)} <span class="sum">({human_size(f.stat().st_size)})</span></li>'
                    )
        parts.append("</ul>")
        return "".join(parts)

    return f'<div class="tree">{describe(pack)}</div>'


def audio_files(pack: Path) -> list[Path]:
    return sorted(
        [p for p in pack.rglob("*") if p.is_file() and p.suffix.lower() in AUDIO_EXT],
        key=lambda p: p.as_posix().lower(),
    )


def nav(active: str, prefix: str) -> str:
    def cls(name: str) -> str:
        return ' style="color:var(--text)"' if name == active else ""

    return f"""<header class="site"><div class="nav">
  <a class="brand" href="{prefix}index.html">🎨 Asset Lab <small>· 素材库</small></a>
  <div class="nav-links">
    <a href="{prefix}index.html"{cls("index")}>Packs</a>
    <a href="{prefix}credits.html"{cls("credits")}>Credits</a>
    <a href="{prefix}inventory.md">Inventory</a>
    <a class="lobby" href="../">← Game Lab</a>
  </div>
</div></header>"""


def footer() -> str:
    n = len(ORDER) if "ORDER" in globals() and ORDER else ""
    count = f"{n} packs" if n else "These packs"
    return f"""<footer class="site">
  <p>{count} were downloaded from official <a href="https://kenney.nl/assets">Kenney</a> pages and include their original license files. Each pack is licensed <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0 Universal</a> (public domain dedication): commercial use and redistribution are allowed, and attribution is not required.</p>
  <p>The original 14 packs are already published at <a href="https://stoneleee.github.io/game-lab/asset-lab/">stoneleee.github.io/game-lab/asset-lab</a>. Later additions in this folder are a local expansion and have not been deployed by the collection pass that added them.</p>
</footer>"""


def figure(src: str, caption: str, href: str | None = None) -> str:
    cap = html.escape(caption)
    img = f'<img src="{html.escape(src)}" alt="{cap}" loading="lazy">'
    if href:
        img = f'<a href="{html.escape(href)}">{img}</a>'
    return f"<figure>{img}<figcaption title=\"{cap}\">{cap}</figcaption></figure>"


def build_pack_page(rec: dict, pack: Path) -> str:
    slug = rec["slug"]
    prefix = "../../"
    asset_prefix = f"../../packs/{slug}/"
    heroes, samples, sheets = pick_images(pack, slug)
    audios = audio_files(pack)
    pixel = " pixel" if slug in PIXEL_SLUGS else ""
    hero_html = ""
    # include official external cover for audio packs if no in-pack preview image
    extra_heroes = []
    if rec.get("cover_external") and not any(is_hero_name(p.name) and p.suffix.lower() in IMAGE_EXT for p in heroes):
        extra_heroes.append(
            figure(f"../../{rec['cover_external']}", "Official pack-page preview", rec.get("cover_source"))
        )
    figs = extra_heroes + [
        figure(asset_prefix + rel_url(p.relative_to(pack)), p.name, asset_prefix + rel_url(p.relative_to(pack)))
        for p in heroes
    ]
    if figs:
        hero_html = f'<h2 class="sec">Official previews</h2><div class="heroes{pixel}">{"".join(figs)}</div>'

    sample_html = ""
    if samples:
        figs = [
            figure(asset_prefix + rel_url(p.relative_to(pack)), p.relative_to(pack).as_posix(), asset_prefix + rel_url(p.relative_to(pack)))
            for p in samples
        ]
        sample_html = (
            f'<h2 class="sec">Sample assets</h2>'
            f'<p class="note">A representative sample, not every file. The full pack is in <code>packs/{html.escape(slug)}/</code>.</p>'
            f'<div class="samples{pixel}">{"".join(figs)}</div>'
        )

    sheet_html = ""
    if sheets:
        figs = [
            figure(asset_prefix + rel_url(p.relative_to(pack)), p.relative_to(pack).as_posix(), asset_prefix + rel_url(p.relative_to(pack)))
            for p in sheets
        ]
        sheet_html = f'<h2 class="sec">Tilesheets &amp; maps</h2><div class="heroes{pixel}">{"".join(figs)}</div>'

    audio_html = ""
    if audios:
        groups: dict[str, list[Path]] = defaultdict(list)
        for a in audios:
            rel_parent = a.parent.relative_to(pack).as_posix()
            groups[rel_parent].append(a)
        blocks = []
        for folder, files in groups.items():
            blocks.append(f'<h3 class="sec">{html.escape(folder)} ({len(files)})</h3><div class="tracks">')
            for a in files:
                src = asset_prefix + rel_url(a.relative_to(pack))
                blocks.append(
                    f'<div class="track"><div class="tname">{html.escape(a.name)}</div>'
                    f'<audio controls preload="none" src="{html.escape(src)}"></audio></div>'
                )
            blocks.append("</div>")
        audio_html = f'<h2 class="sec">Audio</h2>{"".join(blocks)}'

    lic = Path(rec["license_file_abs"]).read_text(encoding="utf-8", errors="replace")
    extra = ""
    if rec.get("extra_credits"):
        extra = f'<p class="note">{html.escape(rec["extra_credits"])}</p>'

    license_rel = Path(rec["license_file_abs"]).relative_to(pack).as_posix()
    license_href = asset_prefix + rel_url(Path(license_rel))

    facts = [
        ("License", f'<span class="badge cc0">CC0 1.0</span> · <a href="{LICENSE_URL}">{html.escape(LICENSE_URL)}</a>'),
        ("Publisher", f'<a href="{PUBLISHER_URL}">Kenney</a>'),
        ("Official source", f'<a href="{html.escape(rec["official_source_url"])}">{html.escape(rec["official_source_url"])}</a>'),
        ("Downloaded", rec["downloaded_date"]),
        ("Unzipped size", rec["unzipped_size_human"]),
        ("Files", str(rec["file_count"])),
        ("Listed assets (Kenney page)", rec.get("published_asset_count") or "—"),
        ("Contains", ", ".join(rec["contains"])),
    ]
    fact_html = "".join(f'<div class="fact"><div class="k">{k}</div><div class="v">{v}</div></div>' for k, v in facts)

    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>{html.escape(rec["display_name"])} · Asset Lab · 素材库</title>
  <link rel="stylesheet" href="../../styles.css"/>
</head>
<body>
{nav("pack", prefix)}
<main class="wrap pack-head">
  <div class="crumbs"><a href="../../index.html">Asset Lab</a> · {html.escape(rec["display_name"])}</div>
  <h1>{html.escape(rec["display_name"])}</h1>
  <p class="lead">{html.escape(rec["description"])}</p>
  <div class="meta-row">
    <span class="badge cc0">CC0 1.0</span>
    <span class="badge cat">{html.escape(rec["category_label"])}</span>
    <span class="pill">{html.escape(rec["unzipped_size_human"])}</span>
    <span class="pill">{rec["file_count"]} files</span>
  </div>
  <div class="facts">{fact_html}</div>
  {hero_html}
  {sample_html}
  {sheet_html}
  {audio_html}
  <h2 class="sec">Pack contents</h2>
  {folder_tree_html(pack)}
  <h2 class="sec">License</h2>
  {extra}
  <p class="note">Original license file: <a href="{html.escape(license_href)}">{html.escape(rec["license_file"])}</a></p>
  <pre class="license">{html.escape(lic)}</pre>
  {footer()}
</main>
</body>
</html>
"""


def cover_src_for_index(rec: dict) -> tuple[str, bool]:
    if rec.get("cover_external"):
        return rec["cover_external"], False
    cover = rec.get("cover") or "Preview.png"
    return f'packs/{rec["slug"]}/{rel_url(Path(cover))}', rec["slug"] in PIXEL_SLUGS


def build_index(recs: list[dict]) -> str:
    cats = ["All"] + list(dict.fromkeys(r["category_label"] for r in recs))
    buttons = "".join(
        f'<button class="{"on" if c=="All" else ""}" data-cat="{html.escape(c)}">{html.escape(c)}</button>'
        for c in cats
    )
    cards = []
    for r in recs:
        src, pixel = cover_src_for_index(r)
        pix = " pixel" if pixel else ""
        cards.append(
            f'''<a class="card" data-cat="{html.escape(r["category_label"])}" href="pack/{html.escape(r["slug"])}/">
  <div class="thumb{pix}"><img src="{html.escape(src)}" alt="{html.escape(r["display_name"])}"></div>
  <div class="card-body">
    <h2>{html.escape(r["display_name"])}</h2>
    <p>{html.escape(r["description"])}</p>
    <div class="card-meta">
      <span><span class="badge cc0">CC0</span> <span class="badge cat">{html.escape(r["category_label"])}</span></span>
    </div>
    <div class="card-meta"><span>{html.escape(r["unzipped_size_human"])} · {r["file_count"]} files</span><span class="go">View →</span></div>
  </div>
</a>'''
        )
    total = human_size(sum(r["unzipped_bytes"] for r in recs))
    nfiles = sum(r["file_count"] for r in recs)
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>Asset Lab · 素材库</title>
  <link rel="stylesheet" href="styles.css"/>
</head>
<body>
{nav("index", "")}
<main class="wrap">
  <section class="hero">
    <h1>Asset Lab · 素材库</h1>
    <p>A curated first batch of complete, officially licensed game asset packs. Every pack here was downloaded from its official Kenney page, includes the original license file, and is <strong>CC0 1.0</strong> — free for commercial use and redistribution. Attribution is not required; this gallery credits the authors anyway.</p>
    <p>Intended public path (not deployed by this prep): <code>https://stoneleee.github.io/game-lab/asset-lab/</code></p>
    <div class="meta-row">
      <span class="badge cc0">CC0 1.0 Universal</span>
      <span class="pill">{len(recs)} packs</span>
      <span class="pill">{total} unzipped</span>
      <span class="pill">{nfiles:,} files</span>
      <span class="pill">Downloaded 2026-12-02</span>
    </div>
  </section>
  <div class="filters" id="filters">{buttons}</div>
  <div class="cards" id="cards">{"".join(cards)}</div>
  {footer()}
</main>
<script>
const filters=document.getElementById('filters');
const cards=[...document.querySelectorAll('a.card')];
filters.addEventListener('click',e=>{{
  const b=e.target.closest('button'); if(!b) return;
  filters.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
  const cat=b.dataset.cat;
  cards.forEach(c=>c.classList.toggle('hidden', cat!=='All' && c.dataset.cat!==cat));
}});
</script>
</body>
</html>
"""


def build_credits(recs: list[dict]) -> str:
    items = []
    for r in recs:
        extra = f'<p>{html.escape(r["extra_credits"])}</p>' if r.get("extra_credits") else ""
        cover_note = ""
        if r.get("cover_source"):
            cover_note = (
                f'<p>Index preview image is the official pack-page preview: '
                f'<a href="{html.escape(r["cover_source"])}">{html.escape(r["cover_source"])}</a></p>'
            )
        items.append(
            f'''<article class="credit" id="{html.escape(r["slug"])}">
  <h2>{html.escape(r["display_name"])}</h2>
  <p>Original pack name: {html.escape(r["original_pack_name"])} · Publisher: <a href="{PUBLISHER_URL}">Kenney</a></p>
  <p>Official source: <a href="{html.escape(r["official_source_url"])}">{html.escape(r["official_source_url"])}</a></p>
  <p>License: <a href="{LICENSE_URL}">{LICENSE_NAME}</a> · Local file: <a href="{html.escape(r["license_file"])}">{html.escape(r["license_file"])}</a></p>
  <p>Attribution: {html.escape(r["attribution"])}</p>
  {extra}{cover_note}
</article>'''
        )
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>Credits · Asset Lab · 素材库</title>
  <link rel="stylesheet" href="styles.css"/>
</head>
<body>
{nav("credits", "")}
<main class="wrap">
  <section class="hero">
    <h1>Credits</h1>
    <p>Every pack in this gallery is <a href="{LICENSE_URL}">CC0 1.0 Universal</a>. Kenney’s official support page states that these assets may be used in commercial projects and that attribution is not required. Credit is listed here anyway.</p>
    <p>License confirmation sources: each pack’s official page (linked below), the license file shipped inside each pack, and <a href="https://kenney.nl/support">kenney.nl/support</a>.</p>
  </section>
  <div class="credit-list">{"".join(items)}</div>
  <h2 class="sec">General thanks</h2>
  <div class="note">
    <p>All 14 packs in this first batch were created and distributed by <a href="https://kenney.nl">Kenney (Kenney Vleugels)</a>. If you want to support more free public-domain game assets, Kenney accepts donations at <a href="https://kenney.nl/donate">kenney.nl/donate</a>.</p>
  </div>
  {footer()}
</main>
</body>
</html>
"""


def build_inventory_md(recs: list[dict], total_bytes: int, total_files: int, skipped: list[dict]) -> str:
    rows = []
    for r in recs:
        rows.append(
            f"| {r['display_name']} | `{r['slug']}` | {r['category_label']} | {r['license_name']} | "
            f"[{r['official_source_url']}]({r['official_source_url']}) | {r['unzipped_size_human']} | {r['file_count']} |"
        )
    skip_rows = "\n".join(
        f"| {s['name']} | {s.get('official_url', '')} | {s['reason']} |" for s in skipped
    )
    lines = [
        "# Asset Lab inventory",
        "",
        "The original 14 packs are already live at https://stoneleee.github.io/game-lab/asset-lab/. Later packs in this inventory are a local expansion; this pass does not deploy or open a PR.",
        "",
        f"- Local path: `/workspace/games/asset-lab/`",
        f"- Public path for the first 14 packs: `https://stoneleee.github.io/game-lab/asset-lab/`",
        f"- Packs: {len(recs)}",
        f"- Total unzipped size: {human_size(total_bytes)} ({total_bytes:,} bytes)",
        f"- Total files: {total_files:,}",
        f"- Downloaded: {DOWNLOADED}",
        f"- Publisher for this batch: [Kenney]({PUBLISHER_URL})",
        f"- License for every included pack: [{LICENSE_NAME}]({LICENSE_URL})",
        "",
        "## Packs",
        "",
        "| Name | Slug | Category | License | Official source | Unzipped size | Files |",
        "| --- | --- | --- | --- | --- | ---: | ---: |",
        *rows,
        "",
        "## Per-pack details",
        "",
    ]
    for r in recs:
        lines += [
            f"### {r['display_name']} (`{r['slug']}`)",
            "",
            f"- Original pack name: {r['original_pack_name']}",
            f"- Category: {r['category_label']} (`{r['category']}`)",
            f"- Official source: {r['official_source_url']}",
            f"- License: {r['license_name']} — {r['license_url']}",
            f"- License file: `{r['license_file']}`",
            f"- Attribution: {r['attribution']}",
            f"- Downloaded: {r['downloaded_date']}",
            f"- Unzipped size: {r['unzipped_size_human']} ({r['unzipped_bytes']:,} bytes)",
            f"- Zip size (as downloaded): {human_size(r['zip_bytes'])} · SHA-256 `{r['zip_sha256']}`",
            f"- File count: {r['file_count']}",
            f"- File types: {', '.join(f'{k} {v}' for k,v in r['file_counts_by_type'].items())}",
            f"- Contains: {', '.join(r['contains'])}",
            f"- Description: {r['description']}",
        ]
        if r.get("published_asset_count"):
            lines.append(f"- Asset count stated on the official page: {r['published_asset_count']}")
        if r.get("released"):
            lines.append(f"- Released (official page): {r['released']}")
        if r.get("extra_credits"):
            lines.append(f"- Extra credits: {r['extra_credits']}")
        if r.get("cover_source"):
            lines.append(f"- Gallery cover (official pack-page preview): {r['cover_source']}")
        lines.append("")
    lines += [
        "## Considered but skipped",
        "",
        "| Item | Official URL | Why it was skipped |",
        "| --- | --- | --- |",
        skip_rows,
        "",
        "## License rule used",
        "",
        "Only packs whose official source clearly allows redistribution on a public website and commercial use were included. This batch is limited to official Kenney downloads that state CC0 on the pack page and ship a CC0 license file. Packs without a clear license, personal-use-only offers, unofficial mirrors, and copyrighted commercial-game rips were not used.",
        "",
    ]
    return "\n".join(lines)


SKIPPED = [
    {"name": "Kenney Game Assets All-in-1", "reason": "Official and CC0, but a 529 MB full-library dump. Far over the unzipped size cap; this batch is a curated subset instead."},
    {"name": "Letter Tiles (Kenney)", "reason": "Official CC0 page exists, but the zip alone is ~14.8 MB for a narrow letter-tile set. Oversized for the value in a first batch."},
    {"name": "Input Prompts (Kenney)", "reason": "Official CC0, ~4.8 MB zip and 1,500 icons. Deferred to keep the first batch compact."},
    {"name": "Abstract Platformer (Kenney)", "reason": "Official CC0 and a solid complete set; skipped only to reduce platformer overlap after including New Platformer, Pixel Platformer, and 1-Bit Platformer."},
    {"name": "Cursor Pack (Kenney)", "reason": "Official CC0; skipped as UI-adjacent overlap with UI Pack and Board Game Icons."},
    {"name": "Game Icons (Kenney)", "reason": "Official CC0; skipped in favor of Board Game Icons, which is a clearer general icon set."},
    {"name": "UI Pack – Adventure (Kenney)", "reason": "Official CC0; skipped in favor of the larger classic UI Pack plus the pixel UI pack."},
    {"name": "Platformer Characters (Kenney)", "reason": "Official CC0; character overlap with New Platformer Pack and Toon Characters."},
    {"name": "Smoke Particles (Kenney)", "reason": "Official CC0; overlap with Particle Pack, and still relatively large (~5.7 MB zip)."},
    {"name": "Digital Audio / Impact Sounds (Kenney)", "reason": "Official CC0; deferred because Interface Sounds and Music Jingles already cover audio in this batch."},
    {"name": "Pattern Pack (Kenney)", "reason": "Official CC0, but patterns are not a complete game-ready set for this first batch."},
    {"name": "puzzle-pack, platformer-pack-redux, emotes (kenney.nl URLs tried)", "reason": "Official Kenney pages returned 404 / do not exist under those slugs."},
    {"name": "OpenGameArt and third-party itch.io packs", "reason": "Not used in this first batch. License quality varies by item; Kenney official pages already provided clear CC0 coverage across the needed categories."},
    {"name": "Any unofficial mirror, sprite rip, or commercial-game art", "reason": "Rejected by the legal rule. None were downloaded."},
]



# Override hardcoded catalogs when tools/pack-meta.json is present.
_PACK_META_PATH = Path(__file__).resolve().parent / "pack-meta.json"
if _PACK_META_PATH.exists():
    PACK_META = json.loads(_PACK_META_PATH.read_text(encoding="utf-8"))
    if PACK_META.get("order"):
        ORDER = PACK_META["order"]
    if PACK_META.get("packs"):
        META = PACK_META["packs"]
        PIXEL_SLUGS = {slug for slug, rec in META.items() if rec.get("pixel")}
    if PACK_META.get("skipped") is not None:
        SKIPPED = PACK_META["skipped"]
else:
    PACK_META = {}


def main() -> None:
    recs = []
    for slug in ORDER:
        pack = PACKS / slug
        meta = META[slug]
        dl = meta
        files = collect_files(pack)
        size = sum(f.stat().st_size for f in files)
        lic = find_license(pack)
        if not lic:
            raise SystemExit(f"missing license in {pack}")
        rec = {
            "slug": slug,
            "display_name": meta["display_name"],
            "category": meta["category"],
            "category_label": meta["category_label"],
            "official_source_url": meta["official_source_url"],
            "license_name": LICENSE_NAME,
            "license_url": LICENSE_URL,
            "attribution": attribution(meta["display_name"], meta["official_source_url"]),
            "original_pack_name": meta["original_pack_name"],
            "publisher": PUBLISHER,
            "publisher_url": PUBLISHER_URL,
            "downloaded_date": DOWNLOADED,
            "unzipped_bytes": size,
            "unzipped_size_human": human_size(size),
            "zip_bytes": dl["zip_bytes"],
            "zip_sha256": dl["zip_sha256"],
            "file_count": len(files),
            "file_counts_by_type": ext_counts(files),
            "contains": meta["contains"],
            "description": meta["description"],
            "published_asset_count": dl.get("published_asset_count"),
            "released": dl.get("released"),
            "license_file": str(lic.relative_to(ROOT).as_posix()),
            "license_file_abs": str(lic),
            "pack_path": str(pack.relative_to(ROOT).as_posix()),
        }
        if meta.get("extra_credits"):
            rec["extra_credits"] = meta["extra_credits"]
        if meta.get("cover"):
            rec["cover"] = meta["cover"]
        if meta.get("cover_external"):
            rec["cover_external"] = meta["cover_external"]
            rec["cover_source"] = meta["cover_source"]
        recs.append(rec)

        page_dir = ROOT / "pack" / slug
        page_dir.mkdir(parents=True, exist_ok=True)
        (page_dir / "index.html").write_text(build_pack_page(rec, pack), encoding="utf-8")
        print("wrote", page_dir / "index.html")

    total_bytes = sum(r["unzipped_bytes"] for r in recs)
    total_files = sum(r["file_count"] for r in recs)

    inventory = {
        "generated": DOWNLOADED,
        "local_path": "/workspace/games/asset-lab/",
        "intended_public_path": "https://stoneleee.github.io/game-lab/asset-lab/",
        "status": "original 14 packs are live; later packs are a local expansion not deployed by this pass",
        "pack_count": len(recs),
        "total_unzipped_bytes": total_bytes,
        "total_unzipped_size_human": human_size(total_bytes),
        "total_file_count": total_files,
        "license_rule": "Only packs with an official source that clearly allows public redistribution and commercial use. This batch is official Kenney CC0 1.0 downloads.",
        "packs": [{k: v for k, v in r.items() if k != "license_file_abs"} for r in recs],
        "skipped": SKIPPED,
    }
    (ROOT / "inventory.json").write_text(json.dumps(inventory, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (ROOT / "inventory.md").write_text(build_inventory_md(recs, total_bytes, total_files, SKIPPED), encoding="utf-8")
    (ROOT / "index.html").write_text(build_index(recs), encoding="utf-8")
    (ROOT / "credits.html").write_text(build_credits(recs), encoding="utf-8")

    (ROOT / "previews" / "SOURCES.md").write_text(
        "\n".join([
            "# Official preview images used only for gallery covers",
            "",
            "These two PNGs are not extra art. They are official preview images from the Kenney pack pages, saved here because the audio packs do not ship a Preview.png.",
            "",
            "- `ui-sfx.png` — https://kenney.nl/media/pages/assets/interface-sounds/428fc5f14c-1677589445/preview_interface.png (from https://kenney.nl/assets/interface-sounds)",
            "- `jingle-box.png` — https://kenney.nl/media/pages/assets/music-jingles/ef8668e122-1677590390/preview-5.png (from https://kenney.nl/assets/music-jingles)",
            "",
        ]),
        encoding="utf-8",
    )

    lobby = """# Proposed Game Lab lobby entry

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
"""
    # Do not overwrite a lobby draft on later collection passes.
    if not (ROOT / "lobby-entry.md").exists():
        (ROOT / "lobby-entry.md").write_text(lobby, encoding="utf-8")

    readme = """# Asset Lab · 素材库

Local static gallery and curated CC0 asset packs for Stone’s Game Lab.

The original 14 packs are already live at `https://stoneleee.github.io/game-lab/asset-lab/`. Later packs collected into this folder are a local expansion; the collection pass that added them does **not** push, open a PR, or deploy.

- Browse: `index.html`
- Credits: `credits.html`
- Inventory: `inventory.md` and `inventory.json`
- Packs: `packs/<slug>/` (original files plus the shipped license)
- Pack pages: `pack/<slug>/`
- Proposed lobby snippet: `lobby-entry.md`

Serve this directory (or its parent) with any static file server. Links are relative so they also work under the `/game-lab/asset-lab/` GitHub Pages subpath.
"""
    (ROOT / "README.md").write_text(readme, encoding="utf-8")
    print("packs", len(recs), "unzipped", human_size(total_bytes), "files", total_files)


if __name__ == "__main__":
    main()
