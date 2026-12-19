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

test('both cemetery endpoints save only verified corrections', async t => {
  const { default: worker } = await import('../server/worker.mjs')
  const { onRequestPost } = await import('../functions/api/correction.js')
  const records = []
  const env = {
    TURNSTILE_SECRET: 'test', TURNSTILE_HOSTNAME: 'example.org',
    CORRECTIONS: { put: async (_, value) => records.push(JSON.parse(value)) }
  }
  t.mock.method(globalThis, 'fetch', async (_, options) => Response.json({
    success: options.body.get('response') === 'valid', action: 'correction', hostname: 'example.org'
  }))
  for (const post of [request => worker.fetch(request, env), request => onRequestPost({ request, env })]) {
    const send = (token, message = 'Sample correction') => post(new Request('https://example.org/api/correction', {
      method: 'POST', body: new URLSearchParams({ 'cf-turnstile-response': token, stone: '10,20', message })
    }))
    assert.equal((await send('')).status, 403)
    assert.equal((await send('bad')).status, 403)
    assert.equal((await send('valid', '  ')).status, 400)
    assert.equal((await send('valid')).status, 200)
    assert.deepEqual(records.splice(0), [{ stone: '10,20', message: 'Sample correction' }])
  }
})

test('mail retries failures and skips delivered reports across pages', async () => {
  const { default: mail } = await import('../server/correction-mail.mjs')
  const rows = [{ name: 'correction:1' }, { name: 'correction:2' }]
  const report = JSON.stringify({ stone: '10,20', message: 'Sample correction' })
  const sent = []
  let fail = true
  const env = {
    CORRECTION_RECIPIENT: 'review@example.org',
    CORRECTIONS: {
      list: async ({cursor}) => cursor ? {keys: rows.slice(1), list_complete: true}
        : {keys: rows.slice(0, 1), cursor: 'next', list_complete: false},
      get: async () => report,
      put: async (name, value, {metadata}) => {
        assert.equal(value, report)
        rows.find(row => row.name === name).metadata = metadata
      }
    },
    MAIL: {send: async email => {
      if (fail) { fail = false; throw new Error('temporarily unavailable') }
      sent.push(email)
      return {messageId: 'message-' + sent.length}
    }}
  }
  await assert.rejects(mail.scheduled({}, env), /1 correction/)
  await mail.scheduled({}, env)
  await mail.scheduled({}, env)
  assert.equal(sent.length, 2)
  assert.equal(sent[0].to, env.CORRECTION_RECIPIENT)
  assert.match(sent[0].text, /Sample correction/)
  assert.match(sent[0].subject, /10,20/)
  assert.doesNotMatch(sent[1].text, /Report ID|correction:/)
  assert.doesNotMatch(sent[1].html, /Report ID|correction:/)
})

test('correction email identifies a person or lists everyone on the shared stone', async () => {
  const { default: mail } = await import('../server/correction-mail.mjs')
  const sent = []
  const env = {
    directory: { '10,20': ['First Example', 'Second Example'] },
    CORRECTION_RECIPIENT: 'review@example.org',
    MAIL: {send: async email => { sent.push(email); return {messageId:'ok'} }},
    CORRECTIONS: {
      list: async () => ({keys: [{name:'correction:one'}, {name:'correction:all'}], list_complete:true}),
      get: async name => JSON.stringify({stone:'10,20', person:name.endsWith('one') ? 1 : undefined, message:'Test'}),
      put: async () => {}
    }
  }
  await mail.scheduled({}, env)
  assert.match(sent[0].subject, /Second Example/)
  assert.doesNotMatch(sent[0].text, /First Example/)
  assert.ok(sent[0].text.includes('<https://poodoo.town/#holy-rosary/10,20/1>'))
  assert.match(sent[1].text, /First Example · Second Example/)
  assert.ok(sent[1].text.includes('<https://poodoo.town/#holy-rosary/10,20>'))
  assert.ok(sent[0].html.includes('href="https://poodoo.town/#holy-rosary/10,20/1"'))
  assert.ok(sent[1].html.includes('href="https://poodoo.town/#holy-rosary/10,20"'))
})

test('correction email escapes visitor text in HTML', async () => {
  const { default: mail } = await import('../server/correction-mail.mjs')
  const sent = []
  await mail.scheduled({}, {
    CORRECTION_RECIPIENT: 'review@example.org',
    MAIL: {send: async email => { sent.push(email); return {messageId:'ok'} }},
    CORRECTIONS: {
      list: async () => ({keys: [{name:'correction:x'}], list_complete:true}),
      get: async () => JSON.stringify({stone:'10,20', message:'<b>bold</b>\nline two'}),
      put: async () => {}
    }
  })
  assert.ok(sent[0].html.includes('&lt;b&gt;bold&lt;/b&gt;<br>line two'))
  assert.doesNotMatch(sent[0].html, /<b>bold/)
})
