# Brief

Blank lines in the prompt were decided here. One line of reason each.

| Line | Choice | Why |
| --- | --- | --- |
| mode | product | The next step for KnowYourIQ is ads, so the product has to be the hero. |
| subject | KnowYourIQ, the live web app | It is what this repository is. |
| viewer | Someone scrolling a feed who likes quick puzzles | They will solve a puzzle before they will read a claim. |
| end state | "I got those. How would I do on the real one?" and a tap on Get started | The wish to know is what the product sells. |
| length | 28 s, 9:16 and 16:9 | Vertical for feeds and stories, wide for YouTube and the site. Long enough for five puzzles and readable price terms. |
| frame rate | 60 | Product and interface motion. |
| brand | From the app: Nunito, the wordmark, Quo, toys, app colours | Derived from the product. |
| facts | The live landing page and the code that renders it | See facts.json. |
| assets | Toys and Quo at 1024 px from brand/assets, real wordmark SVG, UI rebuilt live | The purple scenes are left out: purple was rejected. |
| style | Flat colour fields, chunky tiles, toys with weight | The app's own look, turned up. |
| sound | Original music and effects, no voice | Most feed plays are muted. Everything reads without sound. |
| autonomy | Unattended | No gate was requested. |
| toolchain | HTML, one seek(frame) function, Chromium, ffmpeg | No new dependencies, and every frame is reproducible. |
| sign-off | Wordmark, "How sharp are you today?", Get started | The app's own headline and button. No URL: the only address is a workers.dev one, so it waits for a real domain. |

## Directions considered

1. **The missing piece (chosen).** The app's dashed "?" tile is the lead. The viewer solves five real puzzles, then the same tile asks about them.
2. **Quo sits the test.** A character story. Funny, but the viewer watches someone else play.
3. **The number.** A score spins for 20 seconds before landing. Strong tension, but it sells a number and shows no product.

## Signature moments

1. The answer that doubles until it fills the frame (3, 6, 12, 24, 48).
2. The sock that is tired of waiting, finds its foot, and stamps the scene away.
3. The "?" dropping in as the last character of the headline.

## Storyboard

| Time | On screen | Purpose | Audio | Exit | Carries over |
| --- | --- | --- | --- | --- | --- |
| 0.0 | Cube, ball, cube, ball, cube, ?, with Quo thinking and the wordmark | Hook: the viewer solves it at once | Marimba, hops | Ball lands, tile turns over | Tile, headline |
| 2.0 | 3, 6, 12, 24, ? held a second, then 48 | Harder, bigger | Rising pops, slam | A giant key drags in the next colour | Key |
| 4.5 | One key, four options | Wrong ones fall away | Falling pops, click | Circle opens from the answer | Tile, key |
| 8.2 | Glove on hand, sock needs a foot | Funny, organic beat | Soft thuds | Sock stamps the scene down | The stamp throws in the toys |
| 11.2 | Five toys, then only the duck | Held breath: the viewer has to remember | Music drops to a clock | Can fills the tile | Tile |
| 14.8 | The five answers, named | What the test is | Build | Each tile spreads into night | Tiles |
| 18.0 | Sample score 1-2-0, curve, Quo unlocks it | The reward | The drop | Green fills the frame | Green |
| 22.0 | Green shrinks into the button, headline, ? lands | The ask | Final chord | Hold, one tap | Tile |
