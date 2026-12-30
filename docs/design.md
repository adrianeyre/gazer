# Look and feel

## Themes

[`src/index.css`](../src/index.css) has the colours. There are six themes, each with a light and a dark mode, and a red night theme that replaces them all. Components use names such as `surface`, `ink` and `accent`, never a colour.

To add a theme, give it colours for both modes in `src/index.css`, add it to `THEMES` in [`src/store/appearance-store.ts`](../src/store/appearance-store.ts), and name it in `src/text/en.ts`. A test checks the contrast of every theme in both modes.

A short script in `index.html` sets the theme before anything is drawn, so that the page does not flash. The sky keeps its real colours in every theme but red.

## Type

Headings are in [B612](https://github.com/polarsys/b612), which was drawn for the screens in Airbus cockpits, so it stays clear when it is small, and no two of its characters look alike. Everything else is in the device's own font. The site loads only B612's bold, so lighter text inside a heading, such as a count, needs `font-sans`.

## Controls

The rules come from the craft notes of [Stageshow](https://github.com/benjitaylor/skills), which the interface was redesigned with. No code of its is used.

- Everything over the sky is one material, with one shadow and one border: `WINDOW`, `READABLE` and `ON_SKY` in [`src/ui/readable.ts`](../src/ui/readable.ts).
- A rounded corner inside another is smaller by the space between them.
- Controls that belong together share one bar ([`HudBar.tsx`](../src/ui/HudBar.tsx)). A row's highlight is inset and rounded ([`row.ts`](../src/ui/row.ts)).
- One thing on a card leads, in the accent colour. The rest are outlined.
- Icons are [Phosphor](https://phosphoricons.com), all from [`icons.tsx`](../src/ui/icons.tsx).
- Things only move because of something, and never with reduced motion. The demonstration in the tour plays once.

## Windows

[`useWindowFrame.ts`](../src/ui/window/useWindowFrame.ts) lets a window be dragged and resized, and [`window-store.ts`](../src/store/window-store.ts) remembers where it was left, under `gazer:windows` on the device. A new one needs a name in `WINDOWS`. Whatever dragging does, a button and the keyboard must do too, as [WCAG 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) asks. Below 40rem wide there is no room, so windows are sheets.

A window is remembered where it was left, and only drawn inside a browser that has become smaller. So it goes back when the browser does.

[`CameraWindow.tsx`](../src/ui/cameras/CameraWindow.tsx) is not a dialog that blocks the page, because the view and the card stay in use beside it. YouTube forbids anything in front of its player, so this window is in front of everything but a dialog, and a dialog stops the video first. Nothing may be drawn over the picture: put words and buttons above or below it.

## Dialogs

Every dialog is [`src/ui/Dialog.tsx`](../src/ui/Dialog.tsx), and a test fails if one is not. It has a header with the title and a cross, a body that scrolls, and a footer with the buttons. The header and the footer always stay in view. On a phone it is a sheet along the bottom.

## Footer

[`src/ui/footer`](../src/ui/footer) has the links along the bottom. The version comes from `package.json` and opens `CHANGELOG.md`. The policies are in [`src/text/policies.ts`](../src/text/policies.ts). They have to stay true: a test compares the Cookie Policy with what the code keeps on the device.

## Picture of the ISS

`src/data/cameras/iss-poster.webp` shows before the video from the ISS. With `pnpm preview:public` running, `pnpm take-screenshots iss-poster` takes it again.

## Badges

`scripts/draw-badges.py` models each Badge in 3D and takes its picture, in `src/data/badges`, at 640 by 640 pixels. It needs [Blender](https://www.blender.org) 5.3:

```sh
blender --background --factory-startup --python scripts/draw-badges.py
```

Add `-- moon iss` to draw only some, or `-- --models <folder>` to keep the models as well. A new Badge needs a function there, a rule in [`badges.ts`](../src/data/spotted/badges.ts) and its words in `src/text/en.ts`. There is one picture of each: [`BadgeArt.tsx`](../src/ui/spotted/BadgeArt.tsx) makes it grey and dim until the Badge is earned, and red in the red night theme.

## Icons

`pnpm draw-icons` draws them all from the SVG files in `public`:

| File | For |
|---|---|
| `favicon.svg`, `favicon.ico`, `favicon-96.png` | Browser tabs, old and new |
| `apple-touch-icon.png` | The home screen of an iPhone or iPad |
| `icon-192.png`, `icon-512.png` | Windows, macOS, Linux and ChromeOS |
| `icon-maskable-192.png`, `icon-maskable-512.png` | Android, which cuts them to its own shape |
| `icon-monochrome-512.png` | Android's themed icons |

## Search engines and shared links

`index.html` has the title, the description, the canonical address, Open Graph and Twitter tags, and structured data (JSON-LD). It also has words and headings for readers that do not run the site's code. `public` has `robots.txt`, `sitemap.xml` and `llms.txt`. `scripts/page.test.ts` checks that they agree with each other.

`public/social-card.png` shows when someone shares a link. It is 1200 by 630 pixels, the size that most sites ask for.

After the site is live, check a link with [Facebook's debugger](https://developers.facebook.com/tools/debug/) and [LinkedIn's inspector](https://www.linkedin.com/post-inspector/), and add the site to [Google Search Console](https://search.google.com/search-console).

## Pictures for the README

```sh
pnpm copy-orbital-data
pnpm build
pnpm build:public
pnpm preview
```

Leave that running, and `pnpm preview:public` in another terminal. The first has the airlines and routes of planes, which the public site does not. In a third, `pnpm take-screenshots` takes the pictures in `docs/images` and draws the social card. Every picture is 1440 by 900 pixels. The three phones share one. In the README they are HTML with a set width, because GitHub makes the columns of a Markdown table as wide as their words, and the pictures with them. Give it names to take only some, such as `pnpm take-screenshots sky card`.
