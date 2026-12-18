import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkForms } from '../scripts/check-forms.mjs'
import { protectedPost } from '../server/turnstile.mjs'

test('checks each visitor form and its matching route', async t => {
  const root = mkdtempSync(join(tmpdir(), 'form-check-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const dir of ['game', 'functions/api', 'server']) mkdirSync(join(root, dir), { recursive: true })
  const check = html => {
    writeFileSync(join(root, 'game/index.html'), html)
    return checkForms(root)
  }
  assert.deepEqual(await check('<!-- <form><input> --><form><input type=hidden><button>Play</button></form>'), [])
  for (const field of ['<input>', '<textarea></textarea>', '<select></select>', '</form><input form=x>']) {
    assert.equal((await check('<form id=x>' + field + '</form>')).length, 1)
  }
  const html = `<script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script>
    <form method="post" action="/api/contact"><input name="name">
    <div class="cf-turnstile" data-sitekey="example" data-action="contact"></div></form>`
  assert.match((await check(html))[0], /Siteverify/)
  writeFileSync(join(root, 'server/contact.mjs'), 'export default function submit() {}')
  writeFileSync(join(root, 'server/turnstile.mjs'), 'export function protectedPost() {}')
  writeFileSync(join(root, 'functions/api/contact.js'), `import { protectedPost } from '../../server/turnstile.mjs';
    import submit from '../../server/contact.mjs';
    export const onRequestPost = protectedPost('contact', submit);`)
  assert.deepEqual(await check(html), [])
  for (const invalid of [html + '<form><input></form>', html.replace('api.js', 'other.js'),
    html.replace('data-sitekey', 'title'), html.replace('data-action="contact"', 'data-action="other"'),
    html.replace('<input', '<input formaction="/other"')]) {
    assert.equal((await check(invalid)).length, 1)
  }
  writeFileSync(join(root, 'game/main.ts'), "document.createElement('form')")
  assert.equal((await check(html)).length, 1)
  const run = active => spawnSync(process.execPath, [
    fileURLToPath(new URL('../scripts/check-forms.mjs', import.meta.url)), '--hook'
  ], { cwd: root, encoding: 'utf8', input: JSON.stringify({ stop_hook_active: active }) })
  const first = run(false)
  assert.equal(first.status, 0)
  assert.equal(JSON.parse(first.stdout).decision, 'block')
  const retry = run(true)
  assert.equal(retry.status, 1)
  assert.match(retry.stderr, /dynamic form/)
})

test('only verified submissions reach the handler', async t => {
  const valid = { success: true, action: 'contact', hostname: 'example.org' }
  let result
  const verify = t.mock.method(globalThis, 'fetch', async () => {
    if (!result) throw new Error('offline')
    return Response.json(result)
  })
  const submit = t.mock.fn(() => new Response('ok'))
  const post = protectedPost('contact', submit)
  const send = token => post({
    env: { TURNSTILE_SECRET: 'test', TURNSTILE_HOSTNAME: 'example.org' },
    request: new Request('https://example.org/api/contact', {
      method: 'POST', body: new URLSearchParams({ 'cf-turnstile-response': token, message: 'hello' })
    })
  })
  assert.equal((await send('')).status, 403)
  assert.equal(verify.mock.callCount(), 0)
  for (result of [null, { ...valid, success: false }, { ...valid, action: 'other' }, { ...valid, hostname: 'other' }]) {
    assert.equal((await send('test')).status, 403)
  }
  assert.equal(submit.mock.callCount(), 0)
  result = valid
  assert.equal((await send('test')).status, 200)
  assert.deepEqual([...submit.mock.calls[0].arguments[0]], [['message', 'hello']])
  const [url, options] = verify.mock.calls.at(-1).arguments
  assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify')
  assert.equal(options.body.get('response'), 'test')
  assert.equal(options.body.get('secret'), 'test')
})
