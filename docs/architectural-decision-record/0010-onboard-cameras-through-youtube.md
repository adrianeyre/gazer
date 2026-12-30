# Show Onboard Cameras through YouTube, only after someone presses play

NASA streams video from the International Space Station on YouTube, and Gazer should show it. Until now Gazer has had no third-party scripts, players or cookies. YouTube's player stores data on the device as soon as it loads, even from `youtube-nocookie.com`, and may show advertisements. So Gazer shows its own picture and a short note first, and loads the player only when someone presses play. It asks every time and does not remember the answer.

## Considered Options

- **YouTube's player, after pressing play:** NASA's official video, in the app, and nothing reaches YouTube until someone chooses it. Chosen.
- **YouTube's player straight away:** one press fewer, but YouTube would learn about everyone who opens the window, and would store data without being asked.
- **Only a link to YouTube:** the most private, but people leave the app, and lose sight of where the station is while they watch.
- **NASA's video without YouTube:** no public address for the station's cameras was found that a browser may play.
- **Remembering the choice:** saves a press, but turns one choice into a lasting consent that needs its own setting.

## Consequences

- The security policy allows frames from `www.youtube-nocookie.com` and nowhere else. Gazer still runs no third-party scripts in its own page.
- YouTube refuses to play for sites that hide their address, so the player alone sends Gazer's. It never gets the Observer's place or what is selected.
- YouTube's rules forbid covering the player, so Gazer's controls and notes go around it. The red night theme cannot colour it, so a warning about brightness comes before it.
- Kid mode has no video, because YouTube's player leads to advertisements and other videos.
- NASA can move or stop a stream at any time. The addresses are in one file, a scheduled check looks for ones that have stopped, and "Open on YouTube" is always there.
- Pictures from weather satellites do not need any of this, because they are plain images from NOAA.

## YouTube's terms, read again

On 2026-12-29, before release, [YouTube's rules for players](https://developers.google.com/youtube/terms/required-minimum-functionality) and [its policies for developers](https://developers.google.com/youtube/terms/developer-policies) were read again. The decision stands. They ask for more than was known when it was made:

- **Terms and privacy:** a site with the player must link to YouTube's terms and say that playing means agreeing to them, link to Google's Privacy Policy, and say that others may show advertisements and store data. The note before the video, the Terms and Conditions, the Privacy Policy and the Cookie Policy do.
- **Size and cover:** at least 200 by 200 pixels, with nothing in front of any part. The window cannot be made too small for that, and any dialog removes the player before it opens.
- **Starting by itself:** only when more than half of the player can be seen. It is loaded only after play is pressed, at the top of the window. Safari may still want a second press, on YouTube's own button.
- **Children, not settled:** a site must find out if each video is "made for kids", and turn off tracking for those that are. That needs a key, or a look at NASA's channel. A site must also [tell Google](https://support.google.com/policies/answer/9664901) if any part of it is meant for children. Kid mode has no video, but whether it makes part of Gazer "for children" is a decision for its owner, before launch ([launch steps](../launch.md)).

The player runs in a sandbox. It can run its own scripts, keep its own data and open links in new tabs, but cannot take Gazer's page anywhere else.
