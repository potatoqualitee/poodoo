import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'

const width = 360, height = 216, zoom = 5
const hash = data => createHash('sha256').update(data).digest('hex')
const kit = 'Cottage-Reference-Kit/house-reference'

// Keep input paths, provider arguments and decoder diagnostics out of logs.
class CheckError extends Error {}
function requireCheck(ok, message) {
  if (!ok) throw new CheckError(message)
}

function read(file) {
  try {
    return readFileSync(file)
  } catch {
    throw new CheckError('Cannot read input. Check the extracted kit and required layer files.')
  }
}

function inspect(bytes, mode, config, native) {
  const scale = mode === 'preview' ? zoom : 1
  const w = mode === 'sprite' ? config.width : width * scale
  const h = mode === 'sprite' ? config.height : height * scale
  const overlay = ['sprite', 'landscaping', 'foreground'].includes(mode)
  requireCheck(bytes.length >= 33 && bytes.readUInt32BE(16) === w && bytes.readUInt32BE(20) === h,
    `${mode} requires a ${w} × ${h} PNG.`)
  // Reject animations, concatenated frames and 16-bit samples before decoding to RGBA8.
  requireCheck(bytes[24] <= 8, 'Export an 8-bit PNG.')
  let end = 8
  while (end + 12 <= bytes.length) {
    const type = bytes.toString('latin1', end + 4, end + 8)
    requireCheck(type !== 'acTL', 'Export a single PNG frame.')
    end += bytes.readUInt32BE(end) + 12
    if (type === 'IEND') break
  }
  requireCheck(end === bytes.length, 'Expected one complete PNG.')
  const { data } = PNG.sync.read(bytes)
  const colors = new Set()
  let clear = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const offset = (y * w + x) * 4
      const alpha = data[offset + 3]
      requireCheck(alpha === 255 || alpha === 0, `${mode} has partial alpha.`)
      if (!alpha) {
        requireCheck(overlay, `${mode} must be opaque.`)
        clear++
        continue
      }
      colors.add(data.readUIntBE(offset, 3))
      if (scale > 1) {
        const first = ((y - y % scale) * w + x - x % scale) * 4
        requireCheck(data.readUInt32BE(offset) === data.readUInt32BE(first), 'Mixed 5 × 5 pixel block.')
        if (native) {
          const index = (Math.floor(y / scale) * width + Math.floor(x / scale)) * 4
          requireCheck(data.readUInt32BE(offset) === native.readUInt32BE(index), 'Preview differs from scene.')
        }
      }
    }
  }
  requireCheck([...colors].every(rgb => config.palette.has(rgb)), `${mode} contains off-palette colors.`)
  requireCheck(!overlay || clear > 0, `${mode} needs a transparent background.`)
  requireCheck(mode !== 'sprite' || colors.size > 0, 'Empty house sprite.')
  return { data, colors: colors.size, width: w, height: h }
}

function loadKit() {
  const template = read(join(kit, 'create_image_pro.template.json'))
  const config = JSON.parse(template)
  const { width: w, height: h } = config
  requireCheck(Number.isInteger(w) && w >= 16 && w <= width &&
    Number.isInteger(h) && h >= 16 && h <= height && config.no_background === true,
    'Check the PixelLab canvas and transparency.')
  const photo = config.reference_images?.[0]
  requireCheck(Number.isInteger(config.seed) && photo?.usage && photo.url &&
    config.style_image_url && config.style_image_url !== photo.url &&
    config.style_copy?.toSorted().join() === 'detail,outline,shading',
    'Check the PixelLab seed and separate architecture and style references.')
  requireCheck(config.palette.length === 90 && config.palette.every(c => /^#[0-9a-f]{6}$/i.test(c)),
    'Expected 90 RGB palette entries.')
  const colors = config.palette.map(c => parseInt(c.slice(1), 16))
  config.palette = new Set(colors)
  const gpl = read(join(kit, 'cottage.gpl')).toString()
  const entries = [...gpl.matchAll(/^[ \t]*(\d+)[ \t]+(\d+)[ \t]+(\d+)\b/gm)]
  requireCheck(config.palette.size === 90 && entries.length === 90 &&
    entries.every(([, r, g, b], i) => [r, g, b].every(v => +v <= 255) &&
      Number(r) * 65536 + Number(g) * 256 + Number(b) === colors[i]), 'GPL and template palettes differ.')
  const bytes = read(join(kit, 'cottage-native.png'))
  const reference = inspect(bytes, 'scene', config)
  requireCheck(reference.colors === 90, 'Reference must contain all 90 colors.')
  return { config, reference, sources: { template: hash(template), reference: hash(bytes) } }
}

function compose(folder, x, y, { config, reference, sources }) {
  requireCheck(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 &&
    x + config.width <= width && y + config.height <= height, 'Place the complete sprite inside the scene.')
  function layer(name, mode = name) {
    const bytes = read(join(folder, name + '.png'))
    sources[name] = hash(bytes)
    return inspect(bytes, mode, config)
  }
  const scene = layer('background')
  requireCheck(!scene.data.equals(reference.data), 'Use a house-free background.')
  function paint(image, left, top) {
    for (let row = 0; row < image.height; row++) {
      for (let col = 0; col < image.width; col++) {
        const i = (row * image.width + col) * 4
        if (image.data[i + 3]) {
          const target = ((row + top) * width + col + left) * 4
          scene.data.writeUInt32BE(image.data.readUInt32BE(i), target)
        }
      }
    }
  }
  paint(layer('house', 'sprite'), x, y)
  paint(layer('landscaping'), 0, 0)
  paint(layer('foreground'), 0, 0)
  return scene.data
}

function save(data, config, recipe) {
  const large = Buffer.alloc(width * height * zoom * zoom * 4)
  for (let y = 0; y < height * zoom; y++) {
    for (let x = 0; x < width * zoom; x++) {
      const i = (Math.floor(y / zoom) * width + Math.floor(x / zoom)) * 4
      large.writeUInt32BE(data.readUInt32BE(i), (y * width * zoom + x) * 4)
    }
  }
  const scene = PNG.sync.write({ data, width, height })
  const preview = PNG.sync.write({ data: large, width: width * zoom, height: height * zoom })
  inspect(preview, 'preview', config, inspect(scene, 'scene', config).data)
  const manifest = JSON.stringify({ version: 1, ...recipe, templateSeed: config.seed,
    outputs: { scene: hash(scene), preview: hash(preview) } }, null, 2) + '\n'
  const dir = 'generated-assets/cottages/' + hash(manifest).slice(0, 16)
  for (const [file, bytes] of [['scene.png', scene], ['preview.png', preview], ['manifest.json', Buffer.from(manifest)]]) {
    const path = join(dir, file)
    if (existsSync(path)) {
      requireCheck(read(path).equals(bytes), 'Existing revision differs. Preserved all existing files.')
    } else {
      mkdirSync(dir, { recursive: true })
      writeFileSync(path, bytes, { flag: 'wx' })
    }
  }
  console.log(dir)
}

function main([mode = 'kit', ...args]) {
  const inputs = loadKit()
  const { config, reference, sources } = inputs
  if (mode === 'kit' && !args.length) {
    console.log(`Reference OK. 360 × 216, 90 colors. Sprite ${config.width} × ${config.height}, seed ${config.seed}.`)
  } else if (mode === 'proof' && !args.length) {
    save(reference.data, config, { mode, sources })
  } else if (mode === 'compose' && args.length === 3) {
    const [folder, left, top] = args
    const x = Number(left), y = Number(top)
    const data = compose(folder, x, y, inputs)
    save(data, config, { mode, sources, x, y })
  } else if (['scene', 'sprite', 'preview'].includes(mode) &&
    (args.length === 1 || (mode === 'preview' && args.length === 2))) {
    const native = args.length === 2 ? inspect(read(args[1]), 'scene', config).data : undefined
    const result = inspect(read(args[0]), mode, config, native)
    console.log(`${mode} OK. ${result.width} × ${result.height}, ${result.colors} colors.`)
  } else {
    throw new CheckError('Usage: npm run cottage -- kit | proof | sprite file | scene file | preview file [scene] | compose folder x y')
  }
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(error instanceof CheckError ? error.message : 'Check local kit JSON, PNG encoding and output permissions.')
  process.exitCode = 1
}
