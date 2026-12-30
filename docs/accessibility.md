# Accessibility

Issues #95, #96 and #97. Checked on 2026-12-29 against WCAG 2.2 AA.

**Status: checked by machine and by eye. Nobody has used it with a screen reader yet (#97, and #180 for the list of Landmarks).**

## What was checked

| What | How | Result |
|---|---|---|
| Names, roles and contrast | axe in unit tests, and in a real browser with the real colours, on the main screens, the dialogs, the cards, every theme in light and dark, the red theme and the message for a lost picture. A unit test works out the contrast of each pair of colours in every theme | No problems found. Runs on every change |
| Keyboard | A script pressed Tab through the tour, all the views, the menu, a card and the dialogs, chose an object with Enter and moved the clock with the arrow keys. The smoke test opens the menu, the list and a card with keys only | Everything but pointing the phone works. Every control shows a visible focus |
| Quiz | Unit tests with axe, and a whole round in a browser with keys only | "Name it" describes the country in words, "Capitals" needs no sight of the globe, and answers are marked with words and a shape as well as colour, and read out. "Find it" needs sight of the globe, and says so |
| Text at 200% | A browser with its text size doubled on a 390 by 844 screen, and one zoomed to 200% on 1280 by 800 | The controls wrap and stay on the screen. At this size on a phone, an open card replaces the controls along the bottom until it is closed. The links in the footer become one row that scrolls sideways. The smoke test checks that every other button is on the screen, and that the top and bottom of each dialog stay in view |
| Colour | Chromium's simulation of protanopia, deuteranopia, tritanopia and no colour at all, on the Sky View, the Globe View, the Solar System View, the Visible Passes and the red theme | Nothing depends on colour. What is not Visible is hollow, constellation lines that cannot be seen are dashed, and groups differ in shape and name |
| The list of Landmarks | axe in unit tests and in a real browser, on the list and on a City's card, in the red theme and in every other theme in light and dark. The smoke test goes from the menu to a City's card and back to the same place in the list with keys only | No problems found. A heading marks each continent, each Country or Territory, and its Cities. Arrow keys, Home and End move through the Cities, 50 at a time |
| Dragging | Unit tests and the smoke test move, resize, tile and put back a window with the buttons and the arrow keys | Nothing needs a drag. The 3D views also have buttons to zoom |
| Reduced motion | Everything that moves was read through in the code | It follows the device until someone changes it. Views fade or jump instead of flying and turning |

## What is not as good as it could be

- With protanopia, the red night theme looks dim, because it is almost only red light. It is off unless someone turns it on.
- "Find it" in the quiz cannot be played without seeing the globe. The other two can.
- If planes arrive while someone reads further down "What's overhead", Safari may move the rows on the screen. The focus stays where it is.
- The 3D view itself cannot be read by a screen reader. "What's overhead" in the menu gives the same things as a list, and "Landmarks" gives the continents, Countries, Territories and Cities of the globe.
- NASA's video from the ISS plays in YouTube's own player. Escape does not close the camera from inside it, because the browser gives YouTube the key. Tab goes out of it. It has no captions or description of its own, but the words below it say what it usually shows.

## Try it with VoiceOver

This needs a person (#97). Use an iPhone, or Safari on a Mac with Command and F5.

1. Open the site for the first time. The tour is read out. Set a place in its first step, and finish it.
2. Open "Menu", then "What's overhead". Move by heading: there is one for each kind of thing.
3. Find Jupiter with "Search", and choose it. If it has not risen, its card says so. The focus moves to the card.
4. Read the whole card, and close it. The focus goes back to where it was.
5. Open the button with the time. Change the time of day and the date, press "Play" and "Pause", then "Back to live".
6. Go to "Globe" and "Planets", and back to "Sky".
7. Open "Menu" again, and go to "Look" in its list. Change the mode and the theme, and close it.
8. Go to "Globe", open "Menu" and then "Landmarks". Move by heading: there is one for each continent and, once you open it, one for each Country and Territory. Open "Europe", then "France", and choose Paris. The focus moves to its card. Close the card, and the focus goes back to Paris in the list. Then type "jap" in "Narrow the list", and listen for how many matches there are.
9. Open "Quiz" and play "Capitals", then "Name it". Each question, and whether an answer was right, is read out once.
10. At the bottom of the page, open the version, "Privacy Policy" and "Cookie Policy", and close each. The focus goes back to the link.
11. Open "Menu", then "Cameras", then "Watch the ISS". The focus goes to the title of the camera, and the reader can still go to the rest of the page. Play the video, change the stream and close it. The focus goes back to "Menu".
12. Open a picture from GOES in the same way. The reader says what it shows, when it was taken, and any message as it changes.

Listen for a control with no name, somewhere the reader cannot leave, and anything that is read again and again. The list updates every 5 seconds and must do so in silence. Open an issue for each problem, and say if it should stop the launch.
