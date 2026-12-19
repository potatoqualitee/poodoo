# Private memorial research

Run `python scripts/memorials.py PATH_TO_VINCENT_JSON` with a complete Vincent
export containing a records array. Keep the 1997 survey in `review/holros.txt`.
The optional `review/parish.csv` must be a UTF-8 burial register with this header.

```csv
id,first_name,last_name,maiden_name,birth,death,section,row,plot
```

Use a unique ID per burial and ISO dates (YYYY-MM-DD) or blanks. Exclude living
owners and financial records. Adapt the source to this format before import.

The build replaces `review/memorials.sqlite` after validation. Keep decisions
separate. Rebuilding discards manual edits and records missing from the new
snapshot. Close open database viewers first. Source hashes are in sources,
survey IDs are original line numbers, and raw fields preserve the input records.
Never publish the database or include it in game assets. Media fields are
references only. No remote requests are made.

Open the database locally in SQLite with FTS5. For example, replace the search
term in this query with a surname.

```sql
SELECT source, id, snippet(search, 2, '[', ']', '...', 12)
FROM search WHERE search MATCH 'Example' LIMIT 25;

SELECT e.section, e.row_number, e.reported, e.raw,
       o.display_name, o.birth, o.death, o.evidence, o.url, c.reason
FROM candidates c
JOIN entries e ON e.source=c.source AND e.id=c.entry_id
JOIN obits o ON o.id=c.obit_id
ORDER BY e.section, CAST(e.row_number AS INTEGER);
```

Only a survey plus sign indicates a reported burial. Survey name splitting
and date positions are approximate. A single full date in the birth column
is a provisional clue. Partial dates, initials, spelling variations and
irregular spacing can prevent matches. Check the original line and obituary.
A candidate requires a compatible first and family name and at least one
matching full date. Conflicting dates need review. Cemetery mentions may refer
to another town, a relative or a planned service. Verify burial and location
independently before assigning a monument.

## Locating rows

The same refresh creates three private SQLite views and matching CSVs in review.
Use survey_sections for historical sides of Irving, survey_rows for numbered
ground rows and survey_order for the transcription sequence. Join line_id to
entries.id with source='survey'. E through H have section order only. Positions
count entries, including unmarked records, and are never plot or crypt numbers.

Open anonymous-scene.geojson locally in QGIS. Longitude comes first. The
conversion uses the [map convention](map.md), 8 pixels per metre from (18,972).
The 12 schematic extents and estimated stone centers are game geometry.
Within each extent, north-south runs span at most 1.5 m east-west, split at
north-south gaps over 5 m and require at least five centers spanning 8 m.
Lines use median easting. They can fragment rows, combine nearby alignments
or miss angled rows. Block and run numbers are temporary visual references.

No physical line is assigned to a survey row. Establish section labels,
orientation and row numbering with a dated parish map or documented on-site
references before linking. Keep the 1997 survey convention separate from
current plot numbering. Confirm individual markers independently.

## Private reconstruction study

After running the importer, put the existing local aerial in `review/site8.jpg`
using the [documented extent](map.md#individual-surface-review-local-only).
From the project root run `python scripts/reconstruct.py --focus SECTION ROW ORDINAL`
with a section letter and two one-based numbers. This separate step reads
the anonymous survey row totals and the published scene. It writes local
research files to `review/reconstruction/`. Open `index.html` there offline.
The aerial stays in its original location. Re-run after changing the survey,
grid or scene. No game code reads the study.

The [candidate grid](../world/holy-rosary-survey-grid.json) records approximate
axes in local metres. They were picked by comparing the aerial with peaks of
scene centre easting within each block (0.55 m smoothing). The survey helped
select plausible groupings. The comparison is conditional on this selection.
Aisles, partial rows and later expansion are sources of error. The western
and eastern areas are separated by the main north-south road. Its relationship
to the historical name Irving is a hypothesis.

- Each visible centre contributes to the closest candidate axis within 1.5 m
  and the specified north-south range. Axes start near the road and work
  outward. Surplus axes are left at the back. A skipped interior row would
  change later assignments.
- The script enumerates all permutations on each side. The counts score uses
  the median log ratio of smoothed entries to scaled visible centres
  (offset 3, multiplier 1.5). It adds the absolute median, mean absolute
  deviation from it, 0.09 per row of count mismatch and another 3 per
  missing axis. These are exploratory weights. A shortage of axes is heavily
  disfavoured, so some rankings follow directly from the selected geometry.
- The length score adds the squared log departure of entries per metre
  of row from 0.7. The paired score also keeps consecutive eastern letters
  together, allowing each pair to exchange positions and reverse order.
  The fourth layout simply swaps two neighbouring sections as a check.
- `rows.geojson` contains the preferred row axes. `rows.csv` includes the
  competing fits. `sections.csv` gives the next area under the paired model
  and the change in total loss if that section must move. That alternate
  can have too few axes for all historical rows.
- `sensitivity.csv` varies match radius, count scale and inclusion of the
  length term. `stress.csv` tests reversed axis numbering and omitted counts
  while retaining the fixed geometry. These are internal checks with shared
  inputs. They do not measure geolocation accuracy or burial probabilities.
- `search.csv` gives approximate search centres for the selected ordinal
  under both reading directions. One estimator uses constant spacing, the
  other interpolates through the ordered visible centres. The displayed
  interval spans both estimates at two entries earlier and later with a
  two-metre margin clipped to the proposed row. Its width is illustrative.
  No calibration has established an error radius.

Keep the map, screenshots and hypotheses private. Require a labelled reference
for the section and row and a separate marker check before any real-world
plot assignment. Keep the study files, raw records and aerial out of the game.

## Memorial cards in the cemetery walk

Hover over a stone or hold it for about half a second on a touch screen.
Choose **Read obituary** to open the full text in the walk. Press Escape
or choose **Close** to dismiss. A short tap on the ground still walks.

In **Find a person**, select a portrait to preview the obituary or select
the name to walk. **Walk to them** also starts a visit from the preview.
The photo filter requires a portrait and obituary text on the same record.

The survey records some women only as "Mrs." and a husband's name. The owner
approved restoring 73 of their own names in the game, and they are listed in
`world/holy-rosary-own-names.json`. Each record keeps the survey wording and
dates it matches, her name as given, maiden and married surname in the survey's
spelling, other spellings for search, whether the grave was unmarked and links
to the public records that name her. The directory and card show her name, then
"(noted on the tombstone as Mrs. …)", or "(listed in the 1997 survey as …)" for
an unmarked grave, then those source links. A reviewed stone keeps
the carved wording with her name beneath. The Vincent refresh never edits this
file. A test fails if a record stops matching exactly one survey entry. The
evidence for each name stays in the private research under `review/`.

A record's `birth` and `death` stay as the survey copied them, because they
identify her entry. Where the survey miscopied a date and Find a Grave and the
[Louisiana death index](https://vitalrecords.sos.la.gov/Deaths/DataView.aspx?pid=57)
agree on another, `fixed` holds that date and her sources cite the index. The
game shows and carves the fixed date and notes the survey's reading beneath it.
Add a fix only when both sources agree. The index covers deaths through 1975 and
its ages can be a year or two off.

The game imports the approved directory from `world/holy-rosary-memorials.json`
on every build. The Site workflow tests the directory and offline reader before
publishing to both hosts. Ordinary pushes need no manual export or deployment.

## Automatic Vincent updates

The **Vincent memorials** workflow runs daily at 10:23 UTC on GitHub.
Use **Run workflow** on main to check the feed manually. The preview
checkbox defaults to on. Clear it to publish changes. The workflow
checks the entire Vincent feed, downloads new matched portraits and
preserves the previous directory if an existing entry would be lost.
Portrait keys identify cached CDN URLs. No raw survey, feed or database
is included in the repository or uploaded as an artifact.

The main-only `memorials` environment holds the existing Vincent API
credential in `VINCENT_TOKEN`. The two survey secrets `SURVEY_A` and
`SURVEY_B` are the first 44,000 characters and remainder of the base64
encoding of the LZMA-compressed survey bytes. `SURVEY_SHA` checks the
original bytes with SHA-256. Rotate these through environment secrets.
Keep secret values out of logs, command arguments and source files.

Only changed directories are committed. The job pushes the single
directory file without forcing and explicitly starts the Site workflow
on main to test and deploy both hosts. If deployment fails, check the
Site run before retrying. An obituary alone cannot locate a grave.

GitHub runners cannot see local exports. For a local-only comparison
run `node scripts/python.mjs -m scripts.refresh_vincent --online --force`
in the configured Windows checkout. This uses the ignored local extractor
configuration and leaves any candidate under `review/`. Keep the old
scheduled task disabled while GitHub handles automatic publication.

## Manual research export

After refreshing the private database, generate a candidate locally. The first
command needs ImageMagick and network access to cache portraits in
`review/portraits/`. The second writes `world/generated/memorial-cards.json`.
Both outputs are ignored by Git and do not change the game.

```sh
node scripts/python.mjs -m scripts.cache_portraits
node scripts/python.mjs -m scripts.survey_cards
```

Review the candidate privately. Only after approval for public Git history
and the game, replace `world/holy-rosary-memorials.json` with that candidate.
Run `npm run check` and commit the reviewed snapshot. Keep the database,
source exports, portrait cache and reconstruction files out of Git.

The paired layout groups aerial centres by axis within 1.5 m. The exporter
maps each survey entry’s fractional position in the row to the corresponding
stone in reading order. Several names can appear together. A gap or a later
burial can shift an entire row. Names require a survey burial mark, a parsed
death date or a candidate published obituary. A matching name and date can
still identify the wrong person. Never use these estimates to locate a grave
in the physical cemetery.
