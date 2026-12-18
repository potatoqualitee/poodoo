// Run from the repository root after npm run build. Capture the actual local build.
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const study = await readFile('art-direction/h3-lane-v03/scene.png')
await mkdir('review', { recursive: true })
const output = await mkdtemp(join('review', 'walk-'))
const server = await preview({
  preview: { host: '127.0.0.1', port: 0, strictPort: false, open: false },
  logLevel: 'error'
})
let browser
try {
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch()
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block'
  })
  await page.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const now = Date.now()
  await page.clock.install({ time: new Date(now) })
  await page.goto(origin)
  await page.locator('#open').tap()
  await page.locator('#walk').tap()
  const canvas = page.locator('#walk-canvas')
  await canvas.waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.clock.pauseAt(new Date(now + 60000))
  await page.clock.runFor(250)
  await page.screenshot({ path: join(output, 'phone.png') })

  // Follow the west lane using real input. At 3 cells/s its first junction is 43 cells away.
  const frames = []
  let elapsed = 0
  for (const cells of [0, 6, 13, 18, 43]) {
    const target = Math.round(cells * 1000 / 3)
    if (target > elapsed) {
      await page.keyboard.down('ArrowLeft')
      await page.clock.runFor(target - elapsed)
      await page.keyboard.up('ArrowLeft')
    }
    elapsed = target
    const url = await canvas.evaluate(el => el.toDataURL())
    const bytes = Buffer.from(url.split(',')[1], 'base64')
    await writeFile(join(output, 'west-' + cells + '.png'), bytes)
    frames.push({ cells, label: cells ? 'West · ' + cells + ' cells' : 'Starting point', bytes })
  }
  if (errors.length) throw Error(errors.join('\n'))
  if (frames[0].bytes.equals(frames.at(-1).bytes)) throw Error('View unchanged. Check movement and loading.')

  // Use native pixel dimensions throughout. The approved visitor is the common ruler.
  const board = await browser.newPage({ viewport: { width: 1056, height: 816 } })
  const entries = [{ label: 'Approved H3', bytes: study }, ...frames]
  await board.setContent(`<style>
    body { margin: 24px; display: grid; grid-template-columns: repeat(3, 320px);
      gap: 24px; background: #101534; color: #ffefa9; font: bold 18px/24px system-ui }
    img { display: block; margin: 12px auto 0 }
  </style>` + entries.map(({ label, bytes }) =>
    '<section>' + label + '<img src="data:image/png;base64,' + bytes.toString('base64') + '"></section>'
  ).join(''))
  await board.screenshot({ path: join(output, 'comparison.png'), fullPage: true })

  // Pair the study with the same materials along the current H5 route at integer zoom.
  const entry = frames[0].bytes
  const junction = frames.find(frame => frame.cells === 43).bytes
  const details = [
    ['H3 · Grass and verge', study, 45, 202],
    ['H3 · Posts and rails', study, 204, 169],
    ['H3 · Shade crossing dirt', study, 76, 100],
    ['Entry · Grass and verge', entry, 154, 76],
    ['Entry · Posts and rails', entry, 145, 162],
    ['Junction · Shade on dirt', junction, 158, 85]
  ]
  await board.setViewportSize({ width: 960, height: 720 })
  await board.setContent(`<style>
    body { margin: 24px; display: grid; grid-template-columns: repeat(3, 288px);
      gap: 24px; background: #101534;
      color: #ffefa9; font: bold 17px/24px system-ui }
    div { width: 288px; height: 288px; overflow: hidden; margin-top: 12px }
    img { display: block; transform-origin: top left; image-rendering: pixelated }
  </style>` + details.map(([label, bytes, x, y]) =>
    `<section>${label} · 3×<div><img style="transform: scale(3) translate(-${x}px, -${y}px)"
    src="data:image/png;base64,${bytes.toString('base64')}"></div></section>`
  ).join(''))
  await board.screenshot({ path: join(output, 'materials.png') })
  for (const file of ['materials.png', 'comparison.png', 'phone.png']) console.log('Inspect ' + join(output, file))
} finally {
  await browser?.close()
  await server.close()
}
