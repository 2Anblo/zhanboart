# 深夜放映室 · Homepage Spec

## Purpose

Rebuild the homepage from the frames the author has posted in `/notes`. Almost every image there is a still from a film watched late at night, captured with the author's own one-line reaction. The homepage becomes a private screening room: not a film site, not a review list, but the trace of someone sitting alone in front of a lit screen.

> 屏幕亮着，房间没有开灯。

All previous homepage imagery (rooms, night window, halftone, finale figure) is dropped.

## Source material

- Frames come only from public notes. A curated manifest (`src/data/home-stills.json`) names, per note, which of its images to use and one line of the author's own words from that note.
- `tools/home-stills.mjs` resolves those images from the notes' frontmatter, downloads them once, and writes resized WebP files to `public/images/home/` plus `src/data/homeStills.ts` with real dimensions. The R2 originals are 1–2 MB PNGs, so the homepage never loads them directly.
- Re-run `npm run home:stills` after changing the manifest.

## Scenes

### 0 · 放映 (hero)

- A wide 2.39:1 "screen" in the middle of a dark room, cycling slowly through a handful of frames (crossfade + slow push-in).
- The current frame spills onto the room as a huge, blurred, low-opacity bleed, the way a projector lights the walls.
- The pointer is the projector's beam: a soft light follows it across the room; the screen tilts a few degrees toward it.
- Grain and a faint flicker; a running timecode in the corner.
- Copy: the existing line 屏幕亮着，房间没有开灯。 plus a single subtitle. Text renders immediately; nothing waits for images.

### 1 · 胶片 (reels)

- Pinned section that moves horizontally as the visitor scrolls down: a film strip with sprocket holes.
- Each reel is one note: reel number, date, the author's line, and 2–5 frames.
- Frames are desaturated and dim; the frame closest to the center of the viewport develops into full colour and scales up slightly.
- Each reel links to its note (`/notes/<slug>`).

### 2 · 灯箱 (light table)

- Prints scattered across a light table at slight angles. They can be dragged (pointer events, mouse and touch) and come to the top when touched.
- Hovering/focusing a print shows its date and line.
- A "整理" button gathers them back into the scattered layout.

### 3 · 片尾 (credits)

- End credits that roll up with scroll: the site's sections listed as credits (日志, 动态, 照片, 音乐, 想法, 归档), the latest journal entry, then `zhanbo.art`.

### Chrome

- Fixed mark `z.` (back to top), theme toggle, menu link to `/menu`.

## Light mode

Dark is the late-night screening. Light is a matinee: pale paper-white room, frames printed slightly faded, the beam becomes a warm glare rather than a spotlight. Same layout, different light.

## Performance and accessibility

- Hero loads only the first frame eagerly; everything else is `loading="lazy"` with explicit width/height or aspect-ratio.
- Hero cycling and flicker pause when the hero is off-screen (IntersectionObserver) or the tab is hidden.
- `prefers-reduced-motion`: no cycling, flicker, tilt or pinning; the strip becomes a native horizontal scroller; prints stay put but remain draggable.
- Under 720px: the strip is a native horizontal swipe, fewer prints on the light table, no blur bleed.
- All interactive parts are keyboard reachable; prints have alt text from the author's line.

## Out of scope

- No new content types, no admin changes.
- The manifest is curated by hand; new notes do not appear on the homepage automatically.
