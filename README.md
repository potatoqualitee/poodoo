# Poodoo Prairie

A pixel-art game in the making about visiting loved ones and keeping family memories in Kaplan, Louisiana.

**[Open the map preview](https://poodoo.town/)** · [Run locally](#run-locally) · [Roadmap](TASKS.md)

[![Poodoo Prairie — fireflies at sunset beside the Liberty Rice Mill in Kaplan, Louisiana](game/public/art/liberty-rice-mill.png)](https://poodoo.town/)

## A first look at Kaplan

Choose **Explore map** to see 2.8 km of Kaplan from west to east, including the [western extension](world/kaplan-west.json). Select **Holy Rosary Cemetery** for a closer look at the lanes in a view just 400 metres across.

Use **Town map** to zoom back out or **Back to title** to return to the cover. On a keyboard, press **Enter** on the cover and **Esc** on the map. If the main site is down, [open the backup site](https://poodoo-9ar.pages.dev/).

Choose **Walk the cemetery** on the title screen or **Walk Holy Rosary** on the map. The [direct link](https://poodoo.town/#holy-rosary) opens at the provisional starting point with 80 metres in view. Tap a destination to walk around obstacles, use the arrow keys or WASD, or hold an on-screen direction. Use **−** and **+** on the pad or keyboard, or scroll over the walk, to see 20, 30, 40, 60, 80 or 120 metres across. Zoom in from 40 metres for larger stones and a larger visitor, or zoom out past 120 to see the entire cemetery. Press **0** to return to 40 metres.

The [cemetery layout](docs/map.md#holy-rosary-detail-and-visual-alignment) estimates individual stone positions and shades from aerial imagery. Street views inform visible heights, markers and flowers. A laser survey supplies additional height estimates in the interior. The walk is an artistic reconstruction. It cannot establish burial locations or physical access. Shade trees along the east edge and the narrow concrete walks between the older rows follow the 2023 aerial; see the [imagery corrections](docs/map.md#imagery-corrections).

**What’s next?** The [first playable visit](TASKS.md) will let you meet someone, read a memory and pick up where you left off. A character creator and a private family journal are planned for later.

## Install and explore offline

Open the title screen while online and give the browser time to save the game. Choose **Install app** if it appears, or use your browser’s install menu. On iPhone or iPad, use **Share → Add to Home Screen** in Safari. Open the installed app once while online before taking it offline.

The cover, both map views and credits work offline after the first download. External links still need a connection. After an update downloads, close all open Poodoo Prairie tabs and windows and reopen the app to use the new version.

## Run locally

The preview uses Phaser, TypeScript and Vite. Python builds the map from a local extract. You can run it without API keys, a model subscription or a map service.

With **Node.js 24**, **npm** and **Python 3.11+** installed, run these commands from the repository root on a fresh checkout.

```sh
npm run setup
npm run check
npm run dev
```

Open [the local preview](http://127.0.0.1:5173/). On later visits, just run `npm run dev`.

The service worker runs only in production builds. To try installation and offline play locally, run `npm run build` followed by `npx vite preview --host 127.0.0.1` and open the URL it prints.

<details>
<summary>Setup notes for Windows, macOS and Linux</summary>

Setup uses the npm lockfile and downloads Chromium. On a minimal Linux host, install Chromium's system libraries with `npx playwright install-deps chromium` after installing the Node packages.

The Python scripts use the standard library. On Windows the launcher tries the project-local Python 3.13 install under `.tools/`, then `py -3` and `python`. On macOS and Linux it uses `python3`.

</details>

<details>
<summary>Use a VS Code dev container</summary>

1. Start Docker Desktop with Linux containers. Open this folder in VS Code with the **Dev Containers** extension.
2. Run **Dev Containers: Reopen in Container**. On the first build it installs Node 24, Python, FFmpeg, npm packages and headless Chromium, then builds the map.
3. Run `npm run dev` in the container terminal. Open forwarded port 5173 from the Ports panel.

Linux dependencies live in a Docker volume, separate from Windows `node_modules`. Rebuild the container after changing the Dockerfile. If the lockfile changes, rerun `npm run setup` inside the container.

</details>

## Working on the game

Start with [the map renderer](game/src/atlas.ts), [the map generator](pipeline/map.py) or [the browser test](tests/atlas.spec.ts). The [map notes](docs/map.md) explain the coordinates and known gaps. Keep the original extract and cover unchanged. Put manual map corrections in [world/](world/).

Run `npm run check` after code changes. For visual changes, review the cover, town, cemetery and walking screenshots in `poodoo-prairie-tests` in your system temporary directory. Check `walking-initial.png` for the whole scene and all four directions before scrolling. The next run replaces the captures.

Keep personal references out of public builds and tracked files. Use the private inbox workflow below.

### Make a house

Start with the [private building atlas](docs/references.md) for aerials, street views and gaps in coverage. Run `npm run references` with both local sources and open `references/kaplan/index.html`. Use the [house production guide](tools/houses/production.md) to compare layouts and reuse individual parts.

Open [House factory](tools/houses/index.html) from disk to edit a fictional house, compare local photos and export a grouped SVG or transparent PNG. Choose Dawn, Day, Evening or Night for the whole street. Run `npm run houses` for the daylight sample or `npm run houses -- --time night` to see it after dark. The [developer guide](tools/houses/README.md) covers private batches, the recipe format and adding new parts. The editor runs offline and stays outside the game.

For a cottage-style study, follow the [Cottage Reference Kit guide](.agents/skills/kaplan-houses/references/cottage.md). With the private kit extracted, run `npm run cottage` to check the native reference and palette. Run `npm run cottage -- proof` to export the reference at 1× and 5×. The same tool can check a transparent house and combine four PNG layers offline.

### Make street art from a photo, video or folder

In a Codex chat for this project, run [`$kaplan-street`](.agents/skills/kaplan-street/SKILL.md) with a local path. For example, use `$kaplan-street videos/` for a folder or `$kaplan-street "inbox/buildings/front view.jpg"` for one photo. This uses the local House factory, FFmpeg and ffprobe.

Codex selects views and draws up to three distinct subjects, including storefronts, homes, trees, vehicles and street fixtures. The [recognition guide](.agents/skills/kaplan-street/references/recognition.md) covers the details that make a place feel familiar. Review the private gallery at native scale, switch the signs on and off and compare four lighting variants. To process the rest, use `$kaplan-street continue videos/` with the same path and any feedback. The checkpoint and review notes stay in `review/streets/`, separate from generated sprites. The skill leaves originals, approved assets and the game unchanged.

Try a fictional corner without any personal media. Run `node .agents/skills/kaplan-street/scripts/example.mjs` and open `review/street-sign-study/index.html`. The [object recipe guide](.agents/skills/kaplan-street/references/objects.md) explains how to preserve custom architecture and place objects in a scene.

Use [`$kaplan-place`](.agents/skills/kaplan-place/SKILL.md) with the study directory to compare the artwork with the real town grid. The offline overlay keeps suggested matches separate from confirmed locations. Objects with insufficient evidence stay unplaced. The public game remains a map preview.

### Check work without starting a batch

Use the original input path for a street study and substitute the returned study directory for `review/your-study`. These checks run locally and leave the checkpoint, galleries and approvals unchanged.

| Question | Command |
| --- | --- |
| Where did this study pause? | `node .agents/skills/kaplan-street/scripts/street.mjs "videos/" --status` |
| Are the saved recipes and view links valid? | `node .agents/skills/kaplan-street/scripts/street.mjs "videos/" --check` |
| How many proposed, confirmed and unplaced objects are there? | `node .agents/skills/kaplan-place/scripts/place.mjs "review/your-study" --check` |
| Is a standalone house collection valid? | `npm run --silent houses -- "review/houses.json" --check` |
| Does a packed walk sheet have the expected dimensions and nonempty cells? | `node .agents/skills/kaplan-art/scripts/check-png.mjs sheet "generated-assets/walk.png"` |

The [PNG checker](.agents/skills/kaplan-art/SKILL.md#before-delivery) also accepts `frame`, `portrait` and `image`. A technical check cannot tell whether an entrance matches the reference or a walk cycle reads naturally. Inspect the result at play size.

<details>
<summary>Commands for development, testing and publishing</summary>

| Command | Result |
| --- | --- |
| `npm run dev` | Regenerate map and walking grid data and start Vite on loopback port 5173. |
| `npm run map` | Validate the extract and rebuild the preview and source report. |
| `npm run tiles` | Compile the [Holy Rosary walking grid](docs/map.md#holy-rosary-walking-grid) locally from the pinned map and H1 overlay. |
| `npm run inbox` | Index local references and report new, changed and removed files. |
| `npm run houses -- review/houses.json` | Render a private collection and print the local comparison page path. Omit the file for three fictional examples. |
| `npm test` | Test coordinates, validation, incremental indexing and PR preview cleanup with synthetic data. |
| `npm run build` | Generate the map, type-check TypeScript and bundle the app and versioned offline cache list into `game/dist/`. |
| `npm run test:e2e` | Build and test the production bundle in desktop and phone-sized Chromium using temporary port 4173. |
| `npm run check` | Run tests, build and browser checks together. |
| `npm run check:forms` | Check [visitor forms and Turnstile verification](docs/forms.md). |
| `npm run test:live` | Check the town domain and Pages mirror on desktop and phone-sized Chromium. |
| `npm run deploy` | Run local checks, validate public file paths and publish one build to both sites. |

</details>

<details>
<summary>Project layout and Codex workflows</summary>

| Path | Purpose |
| --- | --- |
| [game/](game/) | Phaser, TypeScript, Vite, the Liberty Rice Mill title and the preserved original cover |
| [kaplan-2km.json](kaplan-2km.json) | Unmodified local map extract, described in [map notes](docs/map.md) |
| [pipeline/](pipeline/) | Python map conversion and local reference indexing |
| [world/](world/) | Generated map report and future hand-authored corrections |
| [art-direction/](art-direction/) | [Approved walking scene and visitor](art-direction/h3-lane-v03/README.md), draft palette and character rules |
| [inbox/](inbox/) | `locations/`, `buildings/`, `people/`, `videos/` and `memories/` |
| [generated-assets/](generated-assets/), [review/](review/), [approved-assets/](approved-assets/) | Separate candidate, review and approved material |
| [tests/](tests/) | Python and Playwright checks |
| [.devcontainer/](.devcontainer/) | Reproducible Linux development environment |
| [.agents/skills/](.agents/skills/) | Project workflows for Codex and Claude Code |

Use the [Poodoo Prairie visual standard](.agents/skills/kaplan-art/references/style.md) for new art. The Liberty Rice Mill title sets the level of detail for the game. Keep the elevated camera and a clear walking surface in playable scenes.

Use `$kaplan-import` to index references, `$kaplan-map` to rebuild geography and `$kaplan-test` to verify changes. `$kaplan-art` and `$kaplan-review` guide local candidate preparation and comparison. Automatic artwork generation, approval controls and scheduled processing are still on the [roadmap](TASKS.md).

Codex and Claude Code share a [prompt hook](scripts/kaplan-skills.mjs). In the Codex CLI, open `/hooks` and review the project's `npm run --silent guide:skills` command before trusting it. It matches phrases locally and suggests relevant skill files to the assistant. For example, “turn this storefront photo into a sprite” suggests art and street skills. “Place the street study on the town map” suggests placement alone.

Claude Code reads the same skills without a copy. When a session starts, a [link script](scripts/link-skills.mjs) points each `.claude/skills/<name>` at `.agents/skills/<name>` with a junction on Windows or a symlink elsewhere. The links are local and ignored by Git. `npm run setup` makes them too. Claude Code lists skills before that hook runs, so in a fresh checkout the first session reads the skill files directly and later sessions load them as skills. Edit the skills in `.agents/skills/`. After adding or renaming one, run `npm run skills:link` and start a new session.

The hook never logs or repeats prompt text, reads private files, or runs the suggested workflows. It stays silent on unmatched prompts. Short follow-ups can miss a match, so you can still name a skill directly. When adding a project skill, give it a rule and a [synthetic example](tests/kaplan-skills.mjs) in `npm test`.

</details>

<details>
<summary>Add references privately</summary>

Drop a file in one of the five `inbox/` folders and run `npm run inbox` twice. The second run should report zero changes. The first pass hashes new files. Later scans skip files whose size and modification time both match. The local index in `review/inbox.json` includes filenames, timestamps, sizes and hashes. The scan does not transcribe media, generate art or send files anywhere.

For a single file or folder use `npm run --silent inbox -- --only "inbox/videos"` with its existing path. Counts and removals apply only to that selection. Add `--rehash` to verify the bytes even when size and modification time match.

Keep personal material out of `game/public/`, source code and tracked documents. Git ignores the inbox, local index, review material, generated art and approved originals. Treat those folders as private working storage and back them up separately. A routine build never replaces approved artwork. The public directory contains the supplied cover, generated map and credits.

</details>

<details>
<summary>Publish to Cloudflare and verify both sites</summary>

The primary site runs on [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/). Wrangler manages the [custom domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) `poodoo.town` on the `poodoo-town` Worker, including DNS and HTTPS. Leave the root hostname assigned to that Worker. The same build also goes to [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) project `poodoo` on production branch `main` to keep the original link working.

The [Site workflow](.github/workflows/site.yml) runs `npm run check` and validates the public files. Each push to `main`, including a merged PR, publishes the tested bundle to both hosts and checks their service workers. The existing Worker domain stays in place.

Open a PR to `main` from a branch in this repository for a public preview. After checks pass, use **View deployment** on the PR or the link in the [PR preview workflow](.github/workflows/preview.yml) summary. The URL follows the pattern `https://pr-123.poodoo-9ar.pages.dev/` and updates with each successful build. Closing or merging the PR removes its Pages deployments. Fork PRs run checks only.

Deployment jobs use GitHub environments restricted to the `main` branch. The preview job runs the workflow and file validator from `main` and treats PR artifacts as static files. Keep these secrets in the indicated environments.

| Secret | Environments | Cloudflare access |
| --- | --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | `preview`, `production` | Account containing the two sites |
| `CLOUDFLARE_PAGES_TOKEN` | `preview`, `production` | [Cloudflare Pages Edit](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) for the hosting account |
| `CLOUDFLARE_WORKER_TOKEN` | `production` | [Workers Editor](https://developers.cloudflare.com/workers/authorization/workers/) scoped to `poodoo-town` |

Keep DNS and route permissions off both tokens. A Pages Edit token can also change the mirror, so keep it out of the PR build job.

For manual recovery, `npm run deploy` publishes the current checkout, including any uncommitted changes. Follow it with `npm run test:live`. To test only the primary site, use `npm run test:live -- --project=town-*`. The manual deployment command uses the signed-in Wrangler profile. On a new machine, run `npx wrangler@4.176.0 login` first.

Only `game/dist/` is uploaded. Review the content as well as the filenames. The [file check](scripts/check-site.mjs) rejects unexpected paths and symlinks. When intentionally adding a new public asset, review its permissions before updating the allowed paths. See [domain checks](docs/domain.md) for DNS and HTTPS troubleshooting.

</details>

## Credits

The [Liberty Rice Mill title](game/public/art/liberty-rice-mill.png) adapts the [original cover](game/public/art/poodoo-prairie.png) supplied for Poodoo Prairie. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Overture Maps Foundation](https://docs.overturemaps.org/attribution/). See [source notes and release checks](docs/map.md). The interface uses Jersey 10 from Fontsource under the SIL Open Font License.
