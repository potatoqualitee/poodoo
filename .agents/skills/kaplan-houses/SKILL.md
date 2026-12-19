---
name: kaplan-houses
description: Design and review Kaplan homes, yards, carports and residential blocks. Use House factory recipes, layered facades or the Cottage Reference Kit for pixel checks and optional PixelLab trials.
---

# Houses on a Kaplan street

For artwork start with [$kaplan-art](../kaplan-art/SKILL.md) and its daylight three-house example. Match the openness of the lawns, variety of roof spans and restrained wear.

Start at the street. Where does somebody pull in with groceries, and which door do they use? Follow the drive past the windows, into the shade and up the steps. That route can tell two houses apart before a single decoration goes on.

Use the [local examples and block study](references/streets.md) to choose forms and check the whole street. Apply [$kaplan-culture](../kaplan-culture/SKILL.md) throughout. Default to an imagined present-day in-town study when the location is open. Keep it off the real map.

## Choose the deliverable

- **Cottage-style sprite or scene** — Follow the [cottage workflow](references/cottage.md) for the private reference kit, PixelLab planning and four-layer composition. Check the architecture against the source before adding landscaping. Run `npm run cottage` locally. Keep remote trials separate and opt-in.
- **Brief or critique** — Describe the roof span, openings from left to right, route from the street and a cue for upkeep. For a brief-only review stop before rendering.
- **Editable house** — Start with the [complete v1 recipe and options](../../../tools/houses/README.md#version-1-recipe). Keep the ID and seed through revisions. In v1 a pair of awnings and a door on the right becomes `["Awning","Awning","Door"]`. A porch adds steps, rails and height. Check those additions against the view.
- **Local photo or video** — Use [$kaplan-street](../kaplan-street/SKILL.md) to preserve views, anonymous IDs and the cursor. If a tree hides the entry, compare another authorized angle. Leave it unresolved if still hidden. A guessed door or a `Wall` bay would both assert unseen geometry.
- **Mapped references** — Use the [offline atlas](../../../docs/references.md) for a requested building. Check possible angles against the footprint and a second view. Keep the full feature ID in the private brief. A sight line cannot establish an address.
- **Custom front** — Try `widths` for uneven bays and `lowerCover` for a low parking roof. Compare **Layout** and the individual layers. For an offset return or another shape the controls lose, use [named layers](../kaplan-street/references/objects.md). Follow [house refinements](../kaplan-street/references/house-refinements.md) to recover manual edits. Keep the prior recipe and cross-reference the replacement privately.

For a standalone v1 collection, use the actual private recipe path from the repository root.

```sh
npm run --silent houses -- "review/houses.json" --check
npm run --silent houses -- "review/houses.json" --time day
```

The first command validates without rendering. For studio studies use the street helper's `--check` and `--render` to include linked views and all lights. Fix the indicated field on failure. A v1 front needs two to six bays and exactly one door. A truck requires parking. Keep evidence gaps in the notes. When an ID is skipped as approved, preserve it. For reproducibility run an unchanged batch twice and check for zero new revisions on the second run.

## What to enforce

- **Keep the mix.** Give everyday houses space alongside poodoo ones and particularly nice ones. Include compact sided houses and low, wide brick homes in the town's repertoire. A deep Acadian porch is one option. Revise a generic block of matching show homes, identical Acadian cottages or uniformly dilapidated houses. A single house need only fit its own site.
- **Choose form and condition separately.** A small house can be immaculate. A handsome big place can have a tacky add-on. For a fictional poodoo detail, try one conspicuously mismatched repair or Christmas lights still clipped to the eaves in July. Leave room for genuinely rough places too. Never rank real homes, assign income or judge the people who live there.
- **Catch a California subdivision look early.** Look for a combination of red barrel tiles, cream stucco arches, walled gravel courts, banks of garage doors and identical setbacks. Rework the roof, parking and lot first. A ranch, garage or stucco accent alone is no reason to reject a house. Keep documented exceptions. The game's no-cactus rule still applies.
- **Protect real places.** Use authorized references for the particular site and year. A footprint cannot tell you the use, front, materials or state of repair. Never assign a fictional design or condition to a real address. Keep identifying details and private references out of prompts, logs, tracked files and public builds.

## Check the brief and the result

1. Name the shape, the route in and one cue for upkeep. For a batch, compare neighbors with color and props mentally removed. If they still repeat, change two substantial features such as roof span and parking position. Preserve repetitions documented on a real street.
2. Inspect every visible house, including backgrounds and variants. Trace the drive to the road and the approach to a usable door. Allow grass where people cross a lawn. Check that posts, hedges and ditches make sense along the route. At play size compare door heights with the same visitor and simplify texture before losing an awning or an open bay.
3. Flag mismatches for revision with a concrete fix. Separate what the sources support, what was invented and what needs evidence. Say when only a brief was checked. Use [$kaplan-art](../kaplan-art/SKILL.md) for candidates and [$kaplan-review](../kaplan-review/SKILL.md) for local comparisons. Leave approval to the owner.

For illustrations and social cards, compare doors, windows and vehicles across neighboring lots. A smaller house can have fewer windows. Shrinking its door, truck and eave height together implies distance, so check that the visible ground and driveway explain that distance. Keep natural differences in setback.

Ground a local detail in its surroundings. Where a walk crosses a roadside ditch, let the grass overlap the lip of a small culvert. Continue the shallow channel along the verge and keep the walk intact above the pipe. A bright arch sitting on the asphalt draws the eye away from the houses.
