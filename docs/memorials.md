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
The card uses the cream paper of the report and reader dialogs. Its header
names the stone and holds the flag for **Report a mistake**. Each person
follows with their dates, any survey reading the records correct and their
public records as links that open in a new tab.
Choose **Read obituary** to open the full text in the walk. Press Escape
or choose **Close** to dismiss.

A short tap opens a stone with a name; a short tap on the ground or on an
unnamed stone still walks. A pointer just beside a small stone selects it,
with more reach for touch. A pale frame and a pointer cursor mark the stone
under the mouse at once, and a finger shows the same frame while pressing.
Stones with a name carry a small brass plate. Once the view packs more than
one walking pixel into a screen pixel, the plate doubles where the slab has
room, so named stones stay visible when zoomed out. A carved design keeps its
own face. The open card's stone gets a gold frame. **Walk here** at the foot
of the card routes to the nearest clear ground beside it.

The directory comes from the 1997 survey and covers only rows that existed
then. The newer sections north of the lanes have no survey rows, so their
stones open no names. Obituaries alone never place a person at a stone.

The survey's mausoleum sections E to H have no row numbers. The survey says
only that they are four mausoleums west of Irving, so
[`world/holy-rosary-mausoleums.json`](../world/holy-rosary-mausoleums.json)
places each section at one of the four buildings the walk draws there, the
largest section at the largest footprint. This is an estimate, and the card
says so. No section board was legible in the June 2022 panoramas. Each
section's people share one key on clear ground in front of the building's
east face, the side nearest Irving that the survey calls the front, and keep
survey order. Pointing at the building opens their card; **Find a person**
walks to the key. As on the ground rows, someone without a "+" waits for a
death date or a record. Where the survey gives only years, the card shows
them as "1997 survey: 1920 – 1988". Move a section by changing its `roof`
and `key` once a dated parish map or a legible board settles it.

Under each name, **Obituaries** lists Vincent Funeral Home and verified
newspaper notices for that person only. Death notices, funeral
announcements, memorial notices and other references have their own
headings, oldest first. Each link opens the original page in a new tab.
Lists longer than four links show three and a **Show more** button. A
continuation page appears under its notice, and so does the same notice
printed again in that issue (**Also printed on page N**). The reader dialog repeats the
same links, so keyboard users can reach them from **Find a person**.

In **Find a person**, select a portrait to preview the obituary or select
the name to walk. **Walk to them** also starts a visit from the preview.
The photo filter requires a portrait and obituary text on the same record.

The survey records some women only as "Mrs." and a husband's name. The owner
approved restoring 73 of their own names in the game, and they are listed in
`world/holy-rosary-own-names.json`. Each record keeps the survey wording and
dates it matches, her name as given, maiden and married surname in the survey's
spelling, other spellings for search, whether the grave was unmarked and links
to the public records that name her. The directory shows her name, then
"(noted on the tombstone as Mrs. …)", or "(listed in the 1997 survey as …)" for
an unmarked grave, then those source links. The card gives the same note as a
sentence under her name and the links beneath her dates. A reviewed stone keeps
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

Anyone else's miscopied date goes in `world/holy-rosary-date-fixes.json` the same
way: the survey wording and dates that identify the entry, `fixed`, the public
records and a short `evidence` note. Find a Grave and the death index must agree.
For a death after 1975, which the index does not cover, a Find a Grave headstone
photo that shows the date can stand in for it. The card shows the fixed date,
notes the survey's reading as "the birth" or "the death" and links the records.
A test fails if a fix stops matching exactly one survey entry, or if anyone in
the directory still dies before they were born.

The other people on those stones link to their own Find a Grave memorials,
listed in `world/holy-rosary-record-links.json` with the survey wording and
dates they match. A link is added only when her memorial lists the person as
family, the first name and surname agree, and their memorial gives the survey's
full death date, and birth date where it has one, with burial in Kaplan. The card,
directory and reader show these links like hers. A test fails if one stops
matching exactly one survey entry beside a restored name.

The game imports the approved directory from `world/holy-rosary-memorials.json`
on every build. The Site workflow tests the directory and offline reader before
publishing to both hosts. Ordinary pushes need no manual export or deployment.

## Find a Grave memorials

Find a Grave lists Holy Rosary as Kaplan Cemetery (cemetery 2178689). Its terms
rule out automated collection, so nothing here fetches it. Save the cemetery's
memorial export as a `.csv` in `review/holy-rosary-db/findagrave/`, with the columns
`memorial_id,name,birth,death,plot,veteran,flowers,grave_photo,url` and dates as
Find a Grave prints them. Then run

```sh
node scripts/python.mjs -m scripts.findagrave
```

Without an export, the script reads search pages copied as text into `.txt` files
in the same folder. Those carry no memorial IDs, so no links. An export replaces
them. The folder gets `findagrave.csv`, `findagrave.sqlite` and `coverage.txt`.
The console shows counts only.

`survey_matches` pairs a memorial with a survey entry that has the same full
death date, first name and family name. `plot_agreement` puts both locations side
by side. Contributors' plot notes use the 1997 survey's section and row letters,
and nearly all matched notes name the same section and row. A plot note is still
a contributor's typing, not a surveyed location.

The same run writes `world/holy-rosary-findagrave.json` for the walk.

- `links` gives survey people their Find a Grave memorial, keyed by the survey
  wording and dates the directory shows. A memorial links when the first and family
  names agree, a full death date matches, or a full birth date where the survey
  has none, and no full birth date disagrees. Each memorial and survey line pair
  only once. The card adds the link to the person's sources.
- `stones` holds people who died from 1997 on, have a section and row, and match no
  survey entry by name with the same birth or death date or the same row. In a
  ground row they take the stones that have no other name, spread evenly in order
  of death, as the survey's own estimates are. Rows past the survey's last row,
  such as D 14 to 18, use the reconstruction's extra row lines. Find a Grave's
  sections E and F, with lettered rows and numbered columns, are the mausoleum
  sections, so those people join the building's key. The card links the memorial,
  says which section and row Find a Grave gives and that the stone is an estimate.
  Earlier deaths missing from the survey stay out of the walk: most are the same
  person spelled or dated differently.
- A stone reviewed in the June 2022 panoramas whose family name could be read can
  take later burials by that name alone. The candidates died from 1997 on, are
  not in the survey and are no cenotaph. A plot note must not point elsewhere: a
  section and row has to be the stone's own row, and off the survey rows only an
  unlettered note such as "Assumption Section" fits. The stone takes them only
  when they fit the name panels left free by named survey occupants of any family,
  counting people who died later, and nobody may be a candidate for two stones. Only
  deaths before the panoramas are placed. Stones on hold and candidates with
  combined names joined by & still count against uniqueness but block placement.
  The directory, card and enlarged headstone identify surname-only matches and
  explain that the full name was not read. These entries follow the reviewed
  recipe to its corrected walk key when one exists. A recipe without a replacement
  in a rebuilt area remains available by directory preview. The private review folder
  `review/holy-rosary-headstones/` must be present; without it nothing is matched.
- Where a reviewer could read a full name and both dates on a stone, the private
  `review/holy-rosary-headstones/names.jsonl` records them. Exactly one memorial
  must agree on given name, family name, birth and death. The person died from
  1997 until the June 2022 panoramas, is not in the survey and is no cenotaph, and
  a plot note with a section and row must be that stone's row. These matches come
  first. They take the person off any row estimate, and the stone is left out of
  family-name matching. The card says the stone was placed by its name and dates.

## Other sources for burials after 1997

The December 2026 search found no public record of plot locations after the
1997 survey other than Find a Grave's plot notes. The export has 2,445 memorials
for deaths from 1997 on. Of those, 698 carry a plot note: 610 give a section and
row, 79 name only the catacomb or a mausoleum and 9 use other wording. A few of these
name sections the survey never had, such as "Assumption Section, Row 15, Lot 229N",
St Jude, Immaculata, Visitation and Southwest. Those sections are probably the
newer ground north of the lanes, but no public map shows where they are. Here is
what else was checked.

| Source | Result |
| --- | --- |
| [VA Nationwide Gravesite Locator data](https://catalog.data.gov/dataset/nationwide-gravesite-locator) (CC0, last updated November 2022) | 199 veterans in Kaplan whose cemetery name is a spelling of Holy Rosary or "Kaplan Cemetery". 183 died from 1997 on. 157 of the 199 match a Find a Grave memorial by name and death date, so "Kaplan Cemetery" means Holy Rosary there too. Section, row and site are blank for every record, so these records confirm a burial but give no location. The extract and the matches are in `review/holy-rosary-db/va/`. |
| BillionGraves, Holy Rosary Cemetery (44717) | Only 6 headstones. Nearby Kaplan cemeteries have fewer than 10 each. |
| Parish website, Funerals & Cemeteries | No map or burial list. The office bills annual care by plot, so its plot register is the authoritative record. It isn't public. Request it from the parish office. |
| Vincent obituaries, Kaplan Herald notices | Searched locally for section, row, lot, crypt and niche wording. None gives a plot at Holy Rosary. |
| USGenWeb Vermilion archives | Lists Edwin Hebert's July 1998 transcription, probably the source of `review/holros.txt`. The server didn't answer during the search. |
| FamilySearch catalog, "Holy Rosary Catholic Cemetery records" | Opening the catalog requires a FamilySearch sign-in. Not checked. |
| Louisiana death index | Covers deaths through 1975 only. |

About one memorial in ten carries GPS coordinates on its
Find a Grave page, but the export leaves them out. Saving those pages by hand,
as the search pages were saved, would give real positions, including for the
named northern sections. The panorama review places five later burials by
family name on four stones. A December 2026 pass reviewed 267 stones seen
face-on within 15 m at full resolution. Seven later burials matched by name
and dates, including one previously placed by row. The directory now contains
407 row estimates and 12 matches to reviewed stones.

## Grave photos and placement

Use only locally supplied photographs. Never automate requests for Find a Grave
pages or photos. Photos can clarify what a monument looks like. They do not
establish a plot location or identify other people on a shared card.

The [headstone guide](../.agents/skills/kaplan-cemetery/references/headstones.md#grave-photo-review)
describes the controlled drawing vocabulary. The renderer applies anonymous
appearance details after placement. The placement generator continues to use
the panorama recipes for occupied plots and shared monuments. A photo review
alone must leave the entire burial directory unchanged.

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

Review the candidate, then replace `world/holy-rosary-memorials.json` with that candidate.
Run `npm run check` and commit the reviewed snapshot. Keep the database,
source exports, portrait cache and reconstruction files out of Git.

To add verified newspaper links, build
`review/holy-rosary-db/memorial-research.sqlite` first (see below). The same
command then writes `world/holy-rosary-newspapers.json`, which is tracked and
published. A person `world/holy-rosary-memorials.json` already names, joined by
stone and name, carries only citations. A survey person known only through
newspapers also carries the survey name, reported status and dates, and the
walk adds them to their stone. Review the diff before committing. The file
never joins the directory itself, so the daily Vincent refresh is unchanged.

The paired layout groups aerial centres by axis within 1.5 m. The exporter
maps each survey entry’s fractional position in the row to the corresponding
stone in reading order. Several names can appear together. A gap or a later
burial can shift an entire row. Names require a survey burial mark, a parsed
death date or a candidate published obituary. A matching name and date can
still identify the wrong person. Never use these estimates to locate a grave
in the physical cemetery.

## Newspaper obituaries

The Vermilion Parish Library archive at
https://vermilion.advantage-preservation.com/ holds the Abbeville Meridional
(1910–2024), Kaplan Herald (1968–2023, later titled The Kaplan Herald),
Gueydan Journal (1994–2023) and Abbeville Progress (1913–1944). Only place
and cemetery phrases are searched remotely. Names are matched locally, so
names from the survey and research files are never sent to the archive.
Notices that name neither Kaplan nor Holy Rosary in a searchable phrase,
or whose OCR garbles every such phrase, remain unindexed. The coverage and
search-manifest reports show what each phrase found by year.

Everything below stays in ignored storage under `review/holy-rosary-db/`.

| File | Contents |
| --- | --- |
| `newspapers.sqlite` | Harvest cache and progress: searches with per-year counts, result pages received, discovered pages, page OCR lines with positions, failures. Never rebuilt. |
| `memorial-research.sqlite` | Rebuilt from the cache, `memorials.sqlite`, `research.sqlite` and `decisions.csv`. People, sources, notices, facts, matches, copies, continuations and coverage. |
| `decisions.csv` | Manual review: `article_id,target,decision,note` with `verified` or `rejected`. Survives every rebuild. |
| `reports/*.csv` | Review lists (new people, enriched memorials, overlaps, conflicts, uncertain matches, failed pages, coverage, search manifest, notice index). |

### Harvest or resume

The archive refuses scripted HTTP clients, and the desktop browser pane
cannot reach a loopback server. The harvester therefore runs inside an
archive viewer tab and keeps its queue in that site's localStorage.

1. `node scripts/python.mjs -m scripts.newspapers init` queues the search
   phrases listed in [newspapers.py](../scripts/newspapers.py).
   `... legacy review/holy-rosary-db/pages.csv` registers the earlier pages.
2. Open any archive viewer page, paste
   [newspaper-harvest.js](../scripts/newspaper-harvest.js) into the console
   and call `__harvest.start([...phrases])`. Requests run one at a time,
   about a second apart, and back off for a minute after a 403, 429 or 5xx.
3. Call `await __harvest.drain(N)` with the previous batch number. Save the
   returned text to a file and run `... -m scripts.newspapers ingest FILE`
   or `ingest --scan FOLDER`. Batches are idempotent. An unacknowledged
   batch is offered again, and pages in it are fetched again after a reload.
4. `... -m scripts.newspapers status` reports searches, pages and failures.
   Calling `start` again resumes. `__harvest.forget(ids)` drops pages from
   the queue. Use `__harvest.reset()` only to start over.

### Rebuild sources and the game

```sh
node scripts/python.mjs -m scripts.obituaries
node scripts/python.mjs -m scripts.survey_cards
npm run build
```

The first command segments each cached page into notices at opener
phrases ("Funeral services for", "Services for", "Mass of Christian
Burial", "In loving memory"), including after a dateline such as
"KAPLAN –", at headlines such as "MRS. ALBERT EXAMPLE DIES", and at a name
with an age that starts a sentence. Up to three preceding lines set in
larger type join the notice as its heading, and a heading name with life
years ("Lionel Example / 1918-1996") names the notice. Lines are joined and
words hyphenated across lines are rejoined before any pattern runs, and
letter-spaced display type is closed up. Pages issued before 1960, and
pages whose OCR order jumps between columns, are read column by column.
A death printed without a year ("died Saturday, February 25") takes its
year from the issue when it falls within 60 days before it, and is marked
`year from issue date`. The first burial statement in a notice decides its
burial class, so a notice that runs into the next one keeps its own. It records the
printed name, age, dates, places, funeral home, service, cemetery wording,
continuation pages and a bounding box in PDF points, keeping original
readings beside normalized values. Burial classes separate confirmed and
planned Holy Rosary burial, mausoleum entombment, the Kaplan Catholic
Cemetery alias, the ambiguous name Kaplan Cemetery, a funeral at Holy
Rosary church with burial elsewhere, other cemeteries, cremation and
memorial services. Identical or near-identical text in another notice is
recorded in `copies` while both remain separate sources.

**Public matching standard.** A notice links to a memorial only when its
family name and given name are compatible with exactly one known person
and either an exact full death or birth date agrees, or the full name
appears in a notice published 0–21 days after the known death with a
consistent stated age, matching printed birth year or a Kaplan or Holy
Rosary burial statement. The 1997 survey also lists stones cut with a birth
date only. A notice matches one of those when the full name, the birth year
(printed or implied by the stated age) and a Kaplan or Holy Rosary burial
statement all agree. Any conflicting date, printed life year, age or middle
initial makes it a conflict. Maiden names count as middle names, so a stone
for "Edna D." agrees with "Edna Marie Doe". A notice that shares only
a surname, or an initial, with a known person can still become a
newspaper-only person; a full-name match awaiting review cannot. Two people meeting the
standard make it uncertain. Probable and uncertain matches, conflicts and
newspaper-only people stay private. A match establishes neither burial
nor grave position. The walk keeps its existing estimated stones.

A verified notice that places the burial in another cemetery is listed in
`reports/burial-place-conflicts.csv` and kept off the card until reviewed,
because the stone, the Vincent link or the notice may be wrong. A `verified`
row in `decisions.csv` for that notice and person is the review: it puts the
citation back on the card. Use it when the OCR ran two notices together and
the burial was read from the other one.

`survey_cards` writes only citation metadata for verified notices:
publication, date, page, notice type, an archive viewer URL and
continuation pages present in the cache. A second printing in the same
issue (`copies` relation `same page` or `same issue, another page`) is
exported under the first printing with `repeat: true`. No OCR text, images or private
notes enter the bundle. URLs must use HTTPS on the archive host, and the
game checks them again before rendering a link.

Without `memorial-research.sqlite`, that file is empty. Rebuilding
`memorials.sqlite` keeps the newspaper cache. Rerun `scripts.obituaries`
afterward because survey and Vincent identifiers can change.
