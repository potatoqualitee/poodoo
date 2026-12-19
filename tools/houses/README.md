# House factory

Make a collection of pixel houses from observations. A person or an assistant reads the photos and describes each front in a JSON recipe. One shared renderer draws the recipe on an integer grid. An awning can change without moving a doorway or redrawing the rest of the block.

The tool runs locally. It has no image recognition, API keys, paid services or publishing step. The three starter homes are fictional. The editor and its outputs live outside the game.

For real homes, start with [One design per home](production.md). It covers what to reuse, how to measure a front and how to spot two designs that lost their differences.

## First run

Open [index.html](index.html) directly in a browser. Keep the four editor files together. No server or install is needed for editing. The batch command uses the project's Node and Playwright setup. From the repository root, follow the [setup instructions](../../README.md#run-locally) once, then run this twice.

```sh
npm run houses
```

Open the printed `index.html`. The first run creates three candidates in a fresh checkout. The next reuses all three. Each comparison row shows up to three houses in recipe order, with links to their SVG, PNG and record.

## Compare layouts and export layers

Start from the [building atlas](../../docs/references.md) when working from a real house. Keep an anonymous recipe ID in the private brief for that footprint. Multiple camera angles can belong to the same house.

Adjust **Width** below each bay to set its span in native pixels. The door, windows, porch, approach and carport follow the new measurements. Choose a carport side to enable **Separate low parking roof**. Use **Layout** to compare up to three neighbors with common paint, window treatments and setbacks. Plants, trucks and repairs disappear in that view. Saved recipes and exports keep their finishes.

The editor checks the selected house against the whole open collection, including other pages. It flags matching or mirrored widths, roof form, parking, porch and openings, even after a repaint. Check those views for a missed difference. The warning allows real lookalikes. It cannot catch every near match or compare separate collections.

Use **Layer** under the preview to isolate a part. Each SVG or PNG export keeps the whole canvas and the same threshold. Stack the parts at (0, 0) in menu order, first at the back. The pickup is separate from the carport. Select **Whole house** or return to **House** for an assembled export. Switching layers never changes the recipe. For example, `Houses.house(recipe, 'day').layers` gives the ordered names and `Houses.house(recipe, 'day', 'entry')` returns the entry alone.

## Time of day

Choose **Dawn**, **Day**, **Evening** or **Night** above the preview. The setting applies to the whole collection, including the street, visitor and thumbnails. **Day** is the original default. Dawn and evening put low light on opposite roof edges. Evening and night add an entry light and warm windows chosen by the house seed. These are illustrative lighting choices. The preview has no clock.

Switching light leaves the recipe, silhouette, pixel dimensions and threshold in place. SVG and PNG exports use the current light. Day keeps the original filename, and other variants get a suffix such as `h001-night.png`. Scenery, the pool of light on the walk and the visitor stay in the preview.

For batches, use one time per run. Omit the recipe path for the fictional street.

```sh
npm run houses -- --time evening
npm run houses -- review/houses.json --time night
```

The batch records `time` in the manifest and gives each lighting variant a separate revision and gallery. Approval by house ID skips that house at every time. To render from code, use `Houses.house(recipe, time)` or `Houses.street(houses, showVisitor, time)` with a lowercase value from `Houses.times`.

## From many photos to one collection

1. Keep authorized views in `inbox/buildings/`. Assign each house a stable ID such as `h104`. Give different views of the same house separate IDs such as `p301` and `p302`. Keep the lookup, date, permission and any uncertainties in a private note in `review/`. Never use an address, person's name or original filename as an ID. Check IDs across collections before combining them.
2. Select or duplicate the nearest silhouette. Expand **Photo references** and choose one or more local views of that house. The arrows cycle views. Replacing the collection or closing the tab releases those views. The editor keeps files in memory and leaves the photo bytes, names and locations out of downloads. Selecting photos does not fill the controls.
3. Read the building from left to right as seen from the road. Match the roof span, count the openings and find the route from the street to the entry. Each bay is one section of the front. Choosing **Door** in a different bay swaps its contents with the old door. Use **+** and **−** to adjust the width. Check whether a pickup or repair is actually visible before enabling it.
4. Use **Street** to compare neighboring recipes, **Visitor** for scale and **Sprite** for transparency. These groupings are for comparison only. Keep hidden features unresolved in your notes. If the design depends on a missing view, hold it for review. The editor requires one visible front door and cannot yet model every layout.
5. **Save recipes** downloads the whole collection. Store private JSON in `review/`. **Open recipes** replaces the collection. SVG and PNG buttons download only the selected house, whatever the preview mode. Keep private sprite downloads in `generated-assets/` and approved originals separate.
6. Run the batch below for the collection. Keep review decisions private. The gallery doesn't grant approval or add anything to a map.

```sh
npm run houses -- review/houses.json
```

## Version 1 recipe

This complete fictional example has two views, two shaded windows and a screen door on the right. Change only `accent` to recolor the awnings and door together.

```json
{
  "version": 1,
  "houses": [
    {
      "id": "h104",
      "refs": ["p301", "p302"],
      "seed": 35,
      "roof": "Gable left",
      "surface": "Slate",
      "walls": "Ivory",
      "accent": "Cypress",
      "bays": ["Awning", "Awning", "Door"],
      "porch": "None",
      "parking": "None",
      "truck": false,
      "garden": "Hedge",
      "repair": false,
      "setback": 9
    }
  ]
}
```

The collection needs at least one house. Field names and option values are case sensitive. Older v1 recipes work unchanged. The optional fields are `refs`, `widths` and `lowerCover`.

| Field | Allowed values and meaning |
| --- | --- |
| `id`, `refs` | Unique house ID starting with `h`, optional list of photo IDs starting with `p`. Each prefix takes 3–8 digits. Supply refs in JSON for provenance. The editor preserves them on import and clears them on duplication. |
| `seed` | Integer 0–99999. Gives repeatable small variations in shingles, bricks, planting and preview trees. |
| `roof` | `Gable left`, `Gable right`, `Hip`, `Side gable` |
| `surface` | `Slate`, `Walnut`, `Tin`, `Gulf` |
| `walls` | `Mint`, `Ivory`, `Butter`, `Brick`, `Sky`, `Peach` |
| `accent` | `Coral`, `Cypress`, `Marine`, `Ochre` |
| `bays` | 2–6 entries. Exactly one `Door`. Other entries may be `Window`, `Pair`, `Awning`, `Shutters` or `Wall`. |
| `widths` | Optional array with one integer per bay. Use 36–60 in steps of four, for example `[40, 52, 36]`. Default 36 each. |
| `lowerCover` | Optional boolean. True needs parking and gives it a separate low metal roof. By default parking shares the main roof. |
| `porch` | `None`, `Left`, `Right`, `Full`. A porch raises the foundation. The two shorter versions cover the end two bays. |
| `parking`, `truck` | `None`, `Left` or `Right`. The pickup boolean requires a carport when true. |
| `garden`, `repair` | `None`, `Hedge` or `Pots`. The repair boolean adds a contrasting roof patch. |
| `setback` | Integer 0–36. Higher values move the house farther from the street in the comparison. |

The editor generates a free ID within the open collection. Give a house the same ID across revisions. Use a separate ID for a different house. For a large job, keep one collection or reserve distinct ID ranges in the private lookup.

## Outputs and revisions

[batch.mjs](batch.mjs) validates the whole collection before writing and renders in offline Chromium. It checks for `approved-assets/houses/<id>` before rendering each ID. A file or directory at that exact path excludes that house from the run and its new gallery. Only the owner should place approvals there. Other approval layouts need an explicit check before use. The editor's manual downloads do not check this folder.

Under `generated-assets/houses-v01/` each `<id>/<revision>/` contains a grouped `house.svg`, a native transparent `house.png` and a `manifest.json`. The manifest records the recipe, renderer hash, dimensions, threshold center and SHA-256 checksums. The renderer hash covers [houses.js](houses.js), including its palette, and the Chromium version. A different renderer, browser version or serialized recipe can create a new revision. The batch checks the sprite hashes before reuse. Existing files are never replaced. Preserve any manual edit separately and move a damaged revision aside before retrying.

Each `batch-…/` directory holds a comparison page. Changing the ordered list of revisions creates a new gallery. Unchanged rows reuse their PNGs in `streets/`. Old galleries stay local, including any earlier views of houses subsequently approved. Back up these ignored folders separately.

## Working on the renderer

- [houses.js](houses.js) exposes `Houses` to both the editor and Playwright. `validate` checks the collection. `geometry` lays out the bay widths plus 8 pixels of wall margin and an optional 60-pixel carport. `house` draws named groups. `street` adds ground, trees, approaches and an optional 24 × 32 scale figure. `png` rasterizes the same SVG.
- Coordinates start at the upper left and increase right and down. The local facade origin is the left wall at the eave. Translate by `(g.x, g.y)` for sprite coordinates. The manifest's `entry` is the threshold at `[g.x + g.door, g.y + 47]`. This is a visual anchor. Collision bounds and a walkable approach still need gameplay design.
- Keep runs integral, leave at least one clear outer pixel, use a dark contour and keep seams quieter than the entry. The daylight colors are a working palette. Edit named groups in an SVG editor for one-off studies. Put reusable corrections into the renderer so the next run preserves them.
- [studio.js](studio.js) is the local editor. It renders three thumbnails at a time, independently of collection length. It never writes into the game or scans the inbox.

### Example extension

To add a bay with a window air conditioner, add `AC` to `options.bay`. In `windowBay`, draw the normal window and put the vent over its lower sash with a group named `ac-` plus the bay number. Keep the body within the 36-pixel span and leave the sill visible. The validator and editor both use the same choice list. Add a synthetic house with two AC bays to [the tests](../../tests/houses.spec.mjs) and check for unique group IDs, clear edges and an unobstructed door. Preserve older recipes when introducing a new required field by migrating them or changing the format version.

### Verification

Run `npm run check`. For a focused pass after a build, run `npx playwright test tests/houses.spec.mjs`. The tests use synthetic files and temporary approvals. Inspect the new street and editor captures under the system temporary directory's `poodoo-prairie-tests`. Compare silhouettes, doorway height, route to the street and planting at native size and integer zoom before requesting approval.
