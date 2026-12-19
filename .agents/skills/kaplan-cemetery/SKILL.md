---
name: kaplan-cemetery
description: Check Holy Rosary and other Kaplan cemetery entrances, lane evidence, provisional spawns and H1 overlays. Plan visits, markers, inscriptions and Catholic observances including wakes, funerals and La Toussaint. Review headstones in the Holy Rosary panoramas and draw them as reusable recipes.
---

# Remembering people in Kaplan

Treat the cemetery as a place people return to. Begin with a particular act of care. Someone makes room for another visitor, pauses at a familiar name, straightens a flower arrangement or prays a decade of the rosary. Give the visitor time and a clear way back.

For artwork start with [$kaplan-art](../kaplan-art/SKILL.md). Keep marker silhouettes recognizable, surfaces quiet and walking space clear. For a geography or text question, answer the question directly without creating a scene.

## Check an entrance or spawn

1. Identify the site using [Grounds and inscriptions](references/grounds.md#identify-the-cemetery-first) and the [map notes](../../../docs/map.md#holy-rosary). Run the [$kaplan-map junction check](../kaplan-map/SKILL.md#trace-lane-connections) with `--site` to find lane junctions, road contacts, boundary crossings and possible spawn points.
2. Compare each lane's shape, position and connections with the available references. For Holy Rosary, check the streets in the map notes and the historical survey's east/west description in the grounds guide. [Trace the approaches and boundary crossings](../kaplan-map/SKILL.md#follow-an-approach-to-a-site) to check where the labels agree or differ. Record sources, dates, findings and limits. Use any other authorized views that show the site. Leave private material alone without permission.
3. Finish the overlay in one file under `world/`. Keep the junctions, road names and calculated crossings, then add lane evidence, source IDs, coordinate convention, entrance status and uncertainties. A shared vertex alone establishes neither a gate nor public access. When the gate is unknown, pick a suitable point from `clear_junctions`, mark the spawn provisional and explain the choice. If none qualify, check another point on a lane before using it.
4. Apply [H1](../../../TASKS.md) to the evidence available. A comparison can establish the layout supported by the map and leave present-day conditions unresolved. The extract, placement export and preview count as one source. A historical description supports only what it describes. H1 allows a provisional spawn and does not require independent imagery or a confirmed gate. Update the checklist once all three lanes have been compared, the overlay verified and the uncertainties recorded. If something remains unchecked, identify the missing comparison.

## Choose the evidence for the scene

- Identify the site, year, occasion and whether this is an anonymous study or a reconstruction. If unspecified, use present-day Holy Rosary as the subject of an **off-map study** and say so.
- For geography, marker forms and lettering, read [Grounds and inscriptions](references/grounds.md). For Mary, devotional objects, Vincent Funeral Home, the funeral rites or November observances, read [Catholic life and funerals](references/funerals.md). Use both for a Catholic cemetery scene.
- Separate a documented local detail, a period-specific observation, a design choice and an unresolved fact. A historical survey can support a type of marker without fixing its position today. Use the actual authorized view for a named stone or a real corner. Resolve conflicts privately or leave the detail open.

| Evidence available | Supported response | Keep open |
| --- | --- | --- |
| Holy Rosary map alone | Use the [boundary and service lanes](../../../docs/map.md#holy-rosary). Label a test spawn provisional if requested. | Gate, accessibility, plot and burial. Keep the church pin separate. |
| A row number followed by `+` in the 1997 survey | Treat it as a reported burial per the [survey conventions](references/grounds.md#read-the-local-surveys-correctly). | Marker shape, a physical cross, modern position and permission to depict anyone. |
| Authorized close view with an unreadable final digit | Preserve visible glyphs line by line in the private record. Request a clearer view only if exact transcription is essential. | Leave the uncertain digit unresolved. Keep names off anonymous studies. |
| A request for a November visit without a year-specific schedule | An ordinary flower-tending visit works. Distinguish November 1, All Saints’ Day, from November 2, All Souls’ Day. | Blessing time, procession and attendance require evidence for that year. |

Example handoff for a proposed shrine at an orange footprint — the footprint supports a building outline. A veiled figure of Mary can be explored off-map. Its location stays unassigned pending a contextual view. Continue with the anonymous study if that fits the request.

## Draw a real Holy Rosary headstone

For a reviewed stone, follow [Headstones from the panoramas](references/headstones.md). Pose the June 2022 panoramas, review each stone in its contact-sheet views, and convert the private catalog into anonymous recipes. The game draws each recipe on the fairy and palette card's grid and as a small marker at the slab's end. Reuse a shared silhouette or carving before drawing a one-off. Names and dates come from the existing directory, never from the review.

## Keep the Catholic character visible

**Christian crosses and the Blessed Virgin Mary belong in the game's Catholic scenes.** Give them a deliberate place. For an anonymous study, try a slender iron cross among quiet stone shapes and a small figure of Mary with a rosary where a visitor can pause. Let the crossbar and the veil read clearly at walking scale. Leave individual name fields blank. Show devotion through an action as well as an object.

For a real view, match what is there. Never assign a symbol to a person, invent the location of a shrine or add a cross to every monument. A labeled study can explore a Marian statue while its presence at a particular spot remains unverified.

## Review before handing off

1. Compare site, time, silhouettes, spacing, symbols, inscription and actions with their respective sources. Keep real plots out of the map without specific evidence and permission. Never turn obituary or survey data into game content by default.
2. Keep personal names, stories, source images and derivatives out of tracked files, logs, network requests and browser builds without explicit owner approval for that use and destination. Use anonymous IDs in working notes. Preserve existing approvals. Use `generated-assets/` for candidates and `review/` for local decisions.
3. For art, inspect the result at native size and close up. Check that the visitor can stand beside the memorial, that the lane remains clear and that no stray letters or invented dates appear. Keep graves and devotional objects free of loot, jokes and horror effects.
4. Return the corrected brief or review with **what is supported**, **what is a design choice** and **what still needs evidence**. Identify the source and year when they matter. If only a brief was checked, say so. Use `$kaplan-map` for geometry, `$kaplan-art` for art production and `$kaplan-review` for candidate comparisons as needed.
