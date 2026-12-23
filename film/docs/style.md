# Style bible

- **Colours (6):** yellow #ffc800, blue #1cb0f6, orange #ff9600, green #58cc02, night #0b1110, white. One flat field per scene, no gradients except the single green light behind the score. No purple fields.
- **Type:** Nunito, 900 for headlines, 800 for labels, pinned in `assets/`. Night on every colour field, so contrast stays above 4.5:1.
- **Objects:** white tiles with a thick lower edge; the dashed light-blue "?" tile is reserved for the thing being asked.
- **Motion:** things fall fast (cubic in), land, squash, ring out. Words rise out of a mask, 3 to 5 frames apart. Camera never moves on its own: scenes change because an object causes it.
- **Impacts:** one ring per correct answer, behind the object, green on light fields, white on green. The 48 gets none: its size is the hit.
- **Blur:** 180 degree shutter, 5 samples, on fast moves only.
