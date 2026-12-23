# Ledger

Every review was done by a reviewer that had not seen the film being built. Reviewers looked at frames, not at live playback, and could not hear the sound.

| Round | Length | Verdict | Biggest problems found | What changed |
| --- | --- | --- | --- | --- |
| 1 (two reviewers) | 26 s | One more pass | Old headline flashed back at 4.1 s; text showed through the black panels; Quo covered the score; 0.25 s to solve 48; brand first seen at 21.5 s | Retimed to 28 s, 1.0 s to solve 48, wordmark and Quo from frame one, Quo moved off the digits, layers reordered |
| 2 | 28 s | One more pass | Rings crossed neighbours and text; hairlines between panels; third score tile overshot; pulse ring crossed the price line; the "?" clipped "are" | Rings hug the tile, final ring removed, panels overlap, overshoot capped, "?" enters level with its line, 1.33 s to solve 48 |
| 3 | 28 s | One more pass | Glove ring behind the "?" tile; slits in 16:9; Quo's feet on the disclaimer; number tiles overlapped; sock rested on the answer tile | Rings cut to object size, panels reach under each other, Quo raised, tiles capped at full size, 16:9 pair scene made smaller |
| 4 | 28 s | One more pass: one must-fix | Quo's head covered the start of the 16:9 curve; one-frame slits remained in 16:9 | Quo moved left and made smaller, close panels tuck under each other. Own measurement: the "?" and 48 were 2.8:1 on their tile, darkened to 5.0:1 |

The round 4 fixes were checked by the builder on single frames, not by a fifth independent review.

## Measurements

| | Round 1 | Round 2 | Final |
| --- | --- | --- | --- |
| Frames (size, 60 fps, exact length) | 1560 of 1560 | 1680 of 1680 | 1680 of 1680 |
| Longest still stretch, 9:16 / 16:9 | 0.23 / 0.23 s | 0.18 / 0.07 s | 0.18 / 0.07 s |
| Total still time, 9:16 / 16:9 | 0.45 / 0.42 s | 0.48 / 0.32 s | 0.62 / 0.35 s |
| Loudness | -14.1 LUFS | -14.0 LUFS | -14.0 LUFS |
| True peak | -1.4 dBTP | -0.4, then -2.1 dBTP after oversampling the limiter | -2.1 dBTP |
| Hits against timing.json | within 0.1 frame | within 0.1 frame | within 0.1 frame |

`qa.py` reports the button sound 1.6 frames late. It is misled by the whoosh before it: the low thud itself starts on frame 1343, as mapped.
