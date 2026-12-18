import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const read = path => readFileSync(path, 'utf8')
const attr = (node, name) => node.attrs.find(a => a.name === name)?.value
const widget = node => attr(node, 'class')?.split(/\s+/).includes('cf-turnstile')

function* elements(root) {
  for (const child of root.childNodes ?? []) {
    if (!child.tagName) continue
    yield child
    yield* elements(child)
  }
}

function acceptsInput(node) {
  if (attr(node, 'disabled') !== undefined || attr(node, 'readonly') !== undefined) return false
  if (node.tagName === 'input') return !/^(hidden|button|submit|reset|image)$/i.test(attr(node, 'type'))
  return ['textarea', 'select'].includes(node.tagName) || ['', 'true', 'plaintext-only'].includes(attr(node, 'contenteditable'))
}

// Keep the entire route declarative so side effects cannot precede verification.
function guardedRoute(root, action) {
  const path = join(root, 'functions', 'api', action + '.js')
  if (!existsSync(path) || !existsSync(join(root, 'server', 'turnstile.mjs')) ||
      !existsSync(join(root, 'server', action + '.mjs'))) return false
  const route = read(path).trim().replaceAll('"', "'").replace(/\s+/g, ' ')
  return route === [
    "import { protectedPost } from '../../server/turnstile.mjs';",
    "import submit from '../../server/" + action + ".mjs';",
    "export const onRequestPost = protectedPost('" + action + "', submit);"
  ].join(' ')
}

export async function checkForms(root) {
  const { parse } = await import('parse5')
  const errors = []
  const game = join(root, 'game')
  for (const file of readdirSync(game, { recursive: true })) {
    if (/^(dist|node_modules|public[\\/]generated)[\\/]/.test(file)) continue
    if (!/\.(html?|[cm]?[jt]sx?|vue|svelte|astro)$/i.test(file)) continue
    const source = read(join(game, file))
    const html = /\.html?$/i.test(file)
    const nodes = html ? [...elements(parse(source, { sourceCodeLocationInfo: true }))] : []
    const scripts = html ? nodes.filter(n => n.tagName === 'script').map(n => n.childNodes[0]?.value ?? '') : [source]
    if (scripts.some(s => /<form\b|createElement\s*\(\s*['"\x60]form['"\x60]/i.test(s)) ||
        nodes.some(n => n.tagName === 'template' && /<form\b/i.test(source.slice(n.sourceCodeLocation.startOffset, n.sourceCodeLocation.endOffset)))) {
      errors.push(file + ' uses dynamic form markup. Use a static HTML form or extend the guard with tests.')
    }
    const loaded = nodes.some(n => n.tagName === 'script' && attr(n, 'src') === 'https://challenges.cloudflare.com/turnstile/v0/api.js')
    for (const form of nodes.filter(n => n.tagName === 'form')) {
      const id = attr(form, 'id')
      const children = [...elements(form)]
      const controls = children.concat(id ? nodes.filter(n => attr(n, 'form') === id) : [])
      if (!controls.some(acceptsInput)) continue
      const where = file + ':' + form.sourceCodeLocation.startLine
      const action = /^\/api\/([a-z][a-z0-9_-]{0,31})$/.exec(attr(form, 'action'))?.[1]
      const widgets = children.filter(widget)
      if (!loaded || widgets.length !== 1 || !attr(widgets[0], 'data-sitekey')?.trim() ||
          !action || attr(widgets[0], 'data-action') !== action ||
          attr(form, 'method')?.toLowerCase() !== 'post' ||
          controls.some(n => attr(n, 'formaction') !== undefined || attr(n, 'formmethod') !== undefined)) {
        errors.push(where + ' needs POST /api/<action>, Turnstile api.js and its own cf-turnstile widget with data-sitekey and matching data-action.')
      } else if (!guardedRoute(root, action)) {
        errors.push(where + ' needs a protectedPost Siteverify route in functions/api/' + action + '.js and a server handler.')
      }
    }
  }
  return errors
}

if (import.meta.main) {
  const hook = process.argv.includes('--hook')
  let retry = false
  let reason
  try {
    retry = hook && JSON.parse(read(0)).stop_hook_active
    const errors = await checkForms(process.cwd())
    if (errors.length) {
      reason = ['Cloudflare Turnstile check failed. See docs/forms.md.', ...errors].join('\n')
    }
  } catch (error) {
    reason = 'Turnstile check could not run. Run npm ci and npm run check:forms. ' + error.message
  }
  if (reason) {
    if (hook && !retry) console.log(JSON.stringify({ decision: 'block', reason }))
    else {
      console.error(reason)
      process.exitCode = 1
    }
  }
}
