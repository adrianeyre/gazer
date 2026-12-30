# Launch Gazer

What is left for v1.0, in order. Each step needs a person. The code for all of it is ready and switched off.

## 1. Settle where planes come from (#106)

The public site has had planes since 2026-12-30, before AvioADSB has said whether that is fine ([ADR-0007](architectural-decision-record/0007-fetch-live-data-in-the-browser.md)). [Ask them](https://avioadsb.org/contact). One setting controls planes, `hasPlanes` in [`src/data/public-site.ts`](../src/data/public-site.ts), along with the Content Security Policy, the messages and the policies.

- **If they agree:** update ADR-0007, PRD 5.1 and `docs/ATTRIBUTION.md`, which say that it is to be confirmed. The rate is in `src/data/aircraft/aircraft-settings.ts`. At one request every 30 seconds for 10 minutes and then every 60 seconds, 100 requests last about 90 minutes a day.
- **If they refuse:** set `hasPlanes` to `false` and deploy. A new source needs a provider like `src/data/aircraft/avioadsb.ts`.
- **Airlines and routes** have a setting of their own, `hasRoutes`. Leave it off until adsbdb's free routes arrive (#73).

`pnpm build:public` and `pnpm preview:public` show the result at http://localhost:5212.

## 2. Try it on real devices (#97, #100, #108)

- [VoiceOver steps](accessibility.md#try-it-with-voiceover)
- [Performance on a phone](performance.md#on-a-phone)
- [How to open the site on a phone](../CONTRIBUTING.md#try-it-on-a-phone)

Say so in #108 if no low-end phone was tried.

For the cameras (#177), on an iPhone and an Android phone, over HTTPS:

1. Pick out the ISS and press "Watch its camera". Play the video, change the stream, and close the window. The sound stops. An iPhone may need a second press, on YouTube's own button.
2. Open GOES-19 and GOES-18 from "Cameras" in the menu.
3. Move the view behind the window while the video plays. It should stay smooth.
4. Turn the phone on its side, with and without a card open.
5. With the phone connected to a computer, open the browser's tools ([Safari](https://developer.apple.com/documentation/safari-developer-tools/inspecting-ios), [Chrome](https://developer.chrome.com/docs/devtools/remote-debugging)). In "Network", nothing with "youtube" in its address comes before you press play.
6. Do steps 9 and 10 of the [VoiceOver steps](accessibility.md#try-it-with-voiceover).

## 3. Settle YouTube's rules about children

This comes before the video is public. [ADR-0010](architectural-decision-record/0010-onboard-cameras-through-youtube.md) has the details.

1. See if NASA has marked either stream as "made for kids". On YouTube, such a video has no comments, and says why. If one is, Gazer may not let YouTube track its viewers, so leave the stream out.
2. Decide if Kid mode makes any part of Gazer "for children". If it does, [tell Google](https://support.google.com/policies/answer/9664901).

## 4. Make the repository public (#109)

1. Check the history. On 2026-12-29 a search of all commits found no keys, tokens or photos. It did not cover the issues and pull requests. Every commit shows its author's name and email address, and that becomes public. For a second opinion, run [gitleaks](https://github.com/gitleaks/gitleaks).
2. Read through the issues and pull requests for private details and places.
3. Rename the repository to `gazer`, and make it public.
4. In each clone, run `git remote set-url origin https://github.com/adrianeyre/gazer.git`.
5. Run the "CI" workflow by hand on `main`. It has never run, because it cannot while the repository is private.
6. Run the "Release" workflow by hand on `main`. It makes version 1.0.0: the tag, the GitHub release, the version in `package.json` and the changelog. After this, it runs on every push to `main` ([how releases work](releases.md)).
7. Run the "Check the cameras" workflow by hand on `main`, and look the next day that it has run by itself (#175). It has never run on GitHub.

## 5. Publish the site (#110)

1. In the repository's settings, under Pages, choose "GitHub Actions" as the source.
2. Add a DNS `CNAME` record for `gazer` that points to `adrianeyre.github.io`.
3. Set `gazer.adrianeyre.co.uk` as the custom domain, wait for the certificate, and turn on "Enforce HTTPS".
4. Under "Secrets and variables", "Actions", "Variables", add `DEPLOY_SITE` with the value `true`.
5. Run the "Deploy" workflow by hand. After this, it runs after every release check on `main`.

To stop deploying, delete the variable. That leaves the site as it is.

## 6. Check the live site (#111)

1. On a phone using mobile data, open https://gazer.adrianeyre.co.uk. Check satellites, planes if they are on, "Point your phone", installing it, and opening it in flight mode.
2. Ask someone new to find something in the sky, and time them. The target is 60 seconds.
3. Share a link in a private chat, and check that the title, the description and the picture show. Facebook and LinkedIn have [pages that check a link](design.md#search-engines-and-shared-links).
4. Add the site to [Google Search Console](https://search.google.com/search-console), with `https://gazer.adrianeyre.co.uk/sitemap.xml`.

## At any time: ask Sen for its video (#176)

Sen streams 4K video of the Earth from the ISS, which Gazer does not use because no terms that allow it were found. Its website has a way to get in touch. A message to send:

> Hello,
>
> I make Gazer (https://github.com/adrianeyre/gazer), a free, open-source map of the sky with no advertising of its own and no accounts. When someone picks out the International Space Station, they can watch NASA's live video from it.
>
> May Gazer also show your live 4K stream (https://www.youtube.com/watch?v=fO9e9jnhYK8), in YouTube's own player, unchanged, and only after someone presses play? If so, what credit would you like, and is there anything that you would not want?
>
> Thank you.

Put the answer in PRD 5.7 and 13, without anyone's personal details. If it is yes, open an issue to add the stream. If it is no, or nothing comes in a month, close #176.
