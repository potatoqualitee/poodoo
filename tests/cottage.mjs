import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'

const cli = fileURLToPath(new URL('../tools/houses/cottage.mjs', import.meta.url))
const encode = image => PNG.sync.write(image)
const bitmap = (width = 360, height = 216) => new PNG({ width, height, fill: true })
const dot = (image, x, y, blue, alpha = 255) =>
  image.data.writeUInt32BE(blue * 256 + alpha, (image.width * y + x) * 4)

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'house-test-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  const kit = 'Cottage-Reference-Kit/house-reference/'
  mkdirSync(join(cwd, kit), { recursive: true })
  function write(file, data) { writeFileSync(join(cwd, file), data) }
  const palette = Array.from({ length: 90 }, (_, i) => '#' + i.toString(16).padStart(6, '0'))
  write(kit + 'create_image_pro.template.json', JSON.stringify({
    width: 160, height: 96, no_background: true, seed: 1, palette,
    reference_images: [{ usage: 'shape', url: 'upload:<photo>' }], style_image_url: 'upload:<example>',
    style_copy: ['outline', 'detail', 'shading']
  }))
  write(kit + 'cottage.gpl', 'GIMP Palette\n' + palette.map((_, i) => '0 0 ' + i).join('\n'))
  const reference = bitmap()
  for (let i = 0; i < reference.width * reference.height; i++) reference.data.writeUInt32BE((i % 90) * 256 + 255, i * 4)
  write(kit + 'cottage-native.png', encode(reference))
  function run(args, failure) {
    const { status, stdout, stderr } = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' })
    assert.equal(status, failure ? 1 : 0, stdout + stderr)
    if (failure) assert.match(stderr, failure)
    assert.doesNotMatch(stdout + stderr, /PRIVATE/)
    return stdout.trim()
  }
  return { run, write, kit, read: file => readFileSync(join(cwd, file)) }
}

test('cottage checks use the local template, detect palette drift and reject broken sprites', t => {
  const { run, write, kit } = fixture(t)
  assert.match(run([]), /90 colors/)
  const sprite = bitmap(160, 96)
  const check = (failure) => {
    write('PRIVATE.png', encode(sprite))
    run(['sprite', 'PRIVATE.png'], failure)
  }
  check(/Empty/)
  dot(sprite, 2, 2, 1, 200)
  check(/partial/)
  dot(sprite, 2, 2, 100)
  check(/off-palette/)
  dot(sprite, 2, 2, 89)
  check()
  sprite.data.fill(0)
  for (let i = 3; i < sprite.data.length; i += 4) sprite.data[i] = 255
  check(/transparent/)
  run(['scene', 'PRIVATE.png'], /360 × 216/)
  run(['scene', 'missing-PRIVATE.png'], /Cannot read/)
  write(kit + 'cottage.gpl', '0 0 0')
  run([], /palettes differ/)
})

test('compose preserves layer order, placement and prior exports, and checks every 5× block', t => {
  const { read, run, write, kit } = fixture(t)
  const background = bitmap(), house = bitmap(160, 96), garden = bitmap(), front = bitmap()
  for (let i = 3; i < background.data.length; i += 4) background.data[i] = 255
  for (let i = 0; i < 3; i++) dot(house, i, 0, 1)
  dot(garden, 10, 20, 2)
  dot(garden, 11, 20, 2)
  dot(front, 10, 20, 3)
  write('house.png', encode(house))
  write('landscaping.png', encode(garden))
  write('foreground.png', encode(front))
  const compose = ['compose', '.', '10', '20']
  run(['compose', '.', '201', '20'], /inside/)
  write('background.png', read(kit + 'cottage-native.png'))
  run(compose, /house-free/)
  write('background.png', encode(background))
  const dir = run(compose)
  assert.equal(run(compose), dir)
  const scene = dir + '/scene.png', preview = dir + '/preview.png'
  const native = PNG.sync.read(read(scene))
  const start = (20 * 360 + 10) * 4
  assert.deepEqual([0, 1, 2, 3].map(i => native.data[start + i * 4 + 2]), [3, 2, 1, 0])
  run(['preview', preview, scene])
  const large = PNG.sync.read(read(preview))
  dot(large, 1799, 1079, 1)
  write('bad.png', encode(large))
  run(['preview', 'bad.png'], /Mixed/)
  const proof = run(['proof'])
  run(['preview', proof + '/preview.png', scene], /differs/)
  dot(house, 2, 0, 4)
  write('house.png', encode(house))
  assert.notEqual(run(compose), dir)
  assert.deepEqual(PNG.sync.read(read(scene)).data, native.data)
  write('house.png', Buffer.concat([encode(house), encode(house)]))
  run(compose, /one complete PNG/)
})
