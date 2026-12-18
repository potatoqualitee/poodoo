# Poodoo Prairie

![Poodoo Prairie in Kaplan, Louisiana, with the Liberty Rice Mill at sunset](game/public/art/poodoo-prairie.png)

An original pixel-art game about walking through Kaplan, Louisiana, visiting loved ones and keeping family memories. The first playable area will be Holy Rosary Cemetery. The long-term plan includes a character creator and a private family journal.

**Ready today** — Open the supplied cover, explore the two-kilometre town map and zoom in on Holy Rosary. The preview draws real road lines, building footprints and the cemetery outline. Walking, portraits, conversations and character creation are [upcoming tasks](TASKS.md).

## Run it

On the prepared Windows checkout, open a terminal in the repo and run `npm run dev`. Visit [localhost on port 5173](http://127.0.0.1:5173). Select **Explore map** and then **Holy Rosary Cemetery**. Use **Town map** for the full area or **Esc** to return to the cover.

### VS Code dev container

1. Start Docker Desktop with Linux containers. Open this folder in VS Code with the **Dev Containers** extension.
2. Run **Dev Containers: Reopen in Container**. On the first build it installs Node 24, Python, FFmpeg, npm packages and headless Chromium, then builds the map.
3. Run `npm run dev` in the container terminal. Open forwarded port 5173 from the Ports panel.

Linux dependencies live in a Docker volume, separate from Windows `node_modules`. Rebuild the container after changing the Dockerfile. If the lockfile changes, rerun `npm run setup` inside the container.

### New checkout without Docker

Install Node.js 24 with npm and Python 3.11 or newer. The Python scripts use the standard library. On Windows the launcher tries the project-local Python 3.13 install under `.tools/`, then `py -3` and `python`. On macOS and Linux it uses `python3`.

```sh
npm run setup
npm run check
npm run dev
```

Setup uses the npm lockfile and downloads Chromium. On a minimal Linux host, install Chromium's system libraries with `npx playwright install-deps chromium` after installing the Node packages. The preview runs locally without API keys, a model subscription or a map service.

## Everyday commands

| Command | Result |
| --- | --- |
| `npm run dev` | Regenerate map data and start Vite on loopback port 5173. |
| `npm run map` | Validate the extract and rebuild the preview and source report. |
| `npm run inbox` | Index local references and report new, changed and removed files. |
| `npm test` | Test coordinates, validation and incremental indexing using synthetic references. |
| `npm run build` | Generate the map, type-check TypeScript and bundle the app into `game/dist/`. |
| `npm run test:e2e` | Run desktop and phone-sized Chromium checks using temporary port 4173. |
| `npm run check` | Run tests, build and browser checks together. |

Playwright saves the cover, town and cemetery screenshots under `poodoo-prairie-tests` in the system temporary directory. The next run replaces them.

## Add references privately

Drop a file in one of the five `inbox/` folders and run `npm run inbox` twice. The second run should report zero changes. The first pass hashes new files. Later scans skip files whose size and modification time both match. The local index in `review/inbox.json` includes filenames, timestamps, sizes and hashes. The scan does not transcribe media, generate art or send files anywhere.

Keep personal material out of `game/public/`, source code and tracked documents. Git ignores the inbox, local index, review material, generated art and approved originals. Treat those folders as private working storage and back them up separately. A routine build never replaces approved artwork. Only the supplied title image and generated map are copied from the public directory into the build.

## Project layout

| Path | Purpose |
| --- | --- |
| [game/](game/) | Phaser, TypeScript, Vite and the original cover PNG |
| [kaplan-2km.json](kaplan-2km.json) | Unmodified local map extract, described in [map notes](docs/map.md) |
| [pipeline/](pipeline/) | Python map conversion and local reference indexing |
| [world/](world/) | Generated map report and future hand-authored corrections |
| [art-direction/](art-direction/) | Draft palette, character proportions and local approved examples |
| [inbox/](inbox/) | `locations/`, `buildings/`, `people/`, `videos/` and `memories/` |
| [generated-assets/](generated-assets/), [review/](review/), [approved-assets/](approved-assets/) | Separate candidate, review and approved material |
| [tests/](tests/) | Python and Playwright checks |
| [.devcontainer/](.devcontainer/) | Reproducible Linux development environment |
| [.agents/skills/](.agents/skills/) | Project workflows for Codex |

## Working with Codex

Use `$kaplan-import` to index references, `$kaplan-map` to rebuild geography and `$kaplan-test` to verify changes. `$kaplan-art` and `$kaplan-review` guide local candidate preparation and comparison. Automatic artwork generation, approval controls and scheduled processing are still on the [roadmap](TASKS.md).

## Credits

Cover artwork supplied for Poodoo Prairie. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Overture Maps Foundation](https://docs.overturemaps.org/attribution/). See [source notes and release checks](docs/map.md). The interface uses Jersey 10 from Fontsource under the SIL Open Font License.
