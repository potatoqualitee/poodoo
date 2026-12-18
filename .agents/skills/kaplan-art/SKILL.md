---
name: kaplan-art
description: Make, revise, prompt or review artwork for Poodoo Prairie. Default to chunky Kaplan pixel art for any subject, including short requests, social and Open Graph images, covers, logos, gameplay scenes, sprites, portraits, buildings, props and UI.
---

## Before the first render

Open [Liberty Rice Mill v03](../../../game/public/art/liberty-rice-mill.png) **as an image** and read the [visual standard](references/style.md). For homes or daylight streets also view `art-direction/approved-examples/kaplan-houses-daylight-v01.png` locally when available. Do this even if the request just says “make artwork”, adds a social card during publishing or names only the subject. Follow an explicit style change for that request.

Separate **what to draw** from **how to draw it**. Keep the subject's proportions, pose and two or three identifying shapes. Use the mill's chunky steps, strong dark contours, grouped light and shadow and broad areas of uninterrupted color. Choose the weather and composition for this scene. The cover's sunset, fireflies and framing branches are specific to that picture.

For example, a drive-in restaurant can read from its long low canopy, angled sign and one open car bay. Give the canopy a bright lip and one connected shadow underneath. Check recognition with the lettering hidden. For a character, put the same care into the silhouette, expression and stance. Spend the sharpest contrast on the face or gesture.

For image generation, use the public v03 artwork as a visual style reference when the tool supports it and its use is permitted. Include the specific shape and lighting decisions in the **first** prompt. “Polished 16-bit pixel art” alone leaves the scale open. Keep local-only examples and personal material local. When drawing by hand or in code, design on a coarse grid from the start. A larger export should enlarge the steps without adding more marks.

## Fit the subject

Apply [$kaplan-culture](../kaplan-culture/SKILL.md) to the brief and the rendered candidate. Check the setting, local wording, food and memorial details before handing it to review.

When a home is visible, apply [$kaplan-houses](../kaplan-houses/SKILL.md) to the brief and the result. Compare rooflines, entrances, parking and upkeep across the batch.

Use [$art-restraint](../art-restraint/SKILL.md) to compare camera, pixel scale and surface detail with the requested reference. Keep the walking surface quiet and test the actual character frame at play size.

Use `art-direction/palette.json` for draft color roles. For sprites check `art-direction/character-rules.json` for frame dimensions, foot anchor, layer order and direction order. Both JSON files are drafts.

## Before delivery

View the actual export beside v03 at equal display width, then at its intended size. Compare a stepped contour, a shadow and an open patch. If leaves turn to flecks, siding to stripes or lettering to smooth poster type, redraw in larger connected shapes. If the result feels like a placeholder, refine the pose, proportions or distinctive construction. Recheck the revision before presenting it as finished. If only a prompt was reviewed, say so.

**Social cards show the game's level of detail.** Use the actual game asset when available and authorized. Otherwise compare the subject at the same size as its game counterpart, including the daylight houses for residential art. Match the steps along an eave, the number of tones in a window and the spacing of marks on a wall. Keep that detail budget even on a large canvas. Use composition, lettering and light for emphasis. Check the thumbnail crop and exact requested wording. For a batch, check one representative render before repeating the treatment.

Keep new candidates under `generated-assets/` with a distinct version and source reference. Check silhouettes at native size, transparent edges, stable feet and all four directions. Keep portraits separate. Never overwrite approved originals or send personal references to an art provider. Identify missing source material rather than inventing a likeness.
