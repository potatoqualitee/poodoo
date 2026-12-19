import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import test from 'node:test'
import { skillContext } from '../scripts/kaplan-skills.mjs'

const event = prompt => ({ hook_event_name: 'UserPromptSubmit', prompt })
const context = prompt => skillContext(event(prompt))?.hookSpecificOutput.additionalContext
const skills = prompt => Array.from((context(prompt) ?? '').matchAll(/\.agents\/skills\/([\w-]+)\/SKILL\.md/g), m => m[1])

test('ordinary requests cover every project skill and suggest each match once', () => {
  const examples = [
    ['Index the new photos and videos in my inbox', ['kaplan-import']],
    ['Refresh just inbox/videos/reel A and rehash it', ['kaplan-import']],
    ['Recheck the file hashes in my inbox', ['kaplan-import']],
    ['rebuild the town map from the Overture extract', ['kaplan-map']],
    ['Fix the Holy Rosary map boundary', ['kaplan-map', 'kaplan-cemetery']],
    ['Have Terra tackle H1 from TASKS.md', ['kaplan-map', 'kaplan-cemetery']],
    ['Work on H1', ['kaplan-map', 'kaplan-cemetery']],
    ['Have Terra tackle H2 on its own', ['kaplan-map', 'kaplan-test']],
    ['Check the Holy Rosary walking grid', ['kaplan-map', 'kaplan-cemetery', 'kaplan-test']],
    ['Run npm run tiles', ['kaplan-map', 'kaplan-test']],
    ['Have Terra tackle H3 on its own', ['kaplan-art', 'kaplan-cemetery', 'kaplan-review']],
    ['Have Terra xhigh try H3 again on its own', ['kaplan-art', 'kaplan-cemetery', 'kaplan-review']],
    ['Finish H3 in TASKS.md', ['kaplan-art', 'kaplan-cemetery', 'kaplan-review']],
    ['Have Terra tackle H4 on its own', ['kaplan-map', 'kaplan-test']],
    ['Fix the mobile layout of the walking controls', ['kaplan-map', 'kaplan-test']],
    ['Check the walking view on a phone', ['kaplan-map', 'kaplan-test']],
    ['Have Terra xhigh tackle H5 on its own', ['kaplan-art', 'kaplan-cemetery', 'kaplan-review', 'kaplan-test']],
    ['Implement H5 from TASKS.md', ['kaplan-art', 'kaplan-cemetery', 'kaplan-review', 'kaplan-test']],
    ['Record the cemetery entrance and lane junctions', ['kaplan-map', 'kaplan-cemetery']],
    ['Check the Holy Rosary spawn against the service roads', ['kaplan-map', 'kaplan-cemetery']],
    ['Which roads meet these lanes on the map?', ['kaplan-map']],
    ['Write Cajun dialogue for a visit to Holy Rosary', ['kaplan-cemetery', 'kaplan-culture']],
    ['Is this gumbo recipe right for Kaplan?', ['kaplan-culture']],
    ['Check our menu for dirty rice and crayfish', ['kaplan-culture']],
    ['Can this 1997 burial survey establish a plot?', ['kaplan-cemetery']],
    ['Add a gravestone recipe for 1660,481', ['kaplan-cemetery']],
    ['Check the west extension for disconnected roads', ['kaplan-map']],
    ['Draw a house with a carport', ['kaplan-art', 'kaplan-houses']],
    ['Sketch a home with a lawn from this photo', ['kaplan-art', 'kaplan-houses', 'kaplan-street']],
    ['Make a plant', ['kaplan-art']],
    ['Turn this storefront photo into a sprite', ['kaplan-art', 'kaplan-street']],
    ['continue the street study from videos/', ['kaplan-art', 'kaplan-street']],
    ['Show the saved street study status', ['kaplan-street']],
    ['Validate my street recipes without rendering', ['kaplan-street']],
    ['Check the saved street study and count confirmed placements', ['kaplan-street', 'kaplan-place']],
    ['Check the placements in review/streets/example', ['kaplan-place']],
    ['Validate my house recipes', ['kaplan-houses']],
    ['Verify the Cottage-Reference-Kit', ['kaplan-houses']],
    ['Generate a cottage with PixelLab', ['kaplan-art', 'kaplan-houses']],
    ['Compare the street study with the previous gallery', ['kaplan-review']],
    ['Place the street study on the town map', ['kaplan-place']],
    ['Overlay the street study on the town map', ['kaplan-place']],
    ['Align review/streets/example with building footprints', ['kaplan-place']],
    ['Match the house sprites to the reference', ['kaplan-art', 'kaplan-houses']],
    ['Compare the map screenshots for review', ['kaplan-review']],
    ['Review these house sprites against approved versions', ['kaplan-art', 'kaplan-houses', 'kaplan-review']],
    ['The scene looks too busy', ['kaplan-art', 'art-restraint']],
    ['Simplify the texture in the grass tiles', ['kaplan-art', 'art-restraint']],
    ['Review my packed walking sheet', ['kaplan-art', 'stardew-art', 'kaplan-review']],
    ['Why does the walk cycle slide?', ['kaplan-art', 'stardew-art']],
    ['Verify the game works offline on a phone', ['kaplan-test']],
    ['Make a Stardew-inspired walk cycle', ['kaplan-art', 'stardew-art']],
    ['Run the Playwright checks on mobile', ['kaplan-test']],
    ['Fix the map renderer and test the build', ['kaplan-map', 'kaplan-test']],
    ['Rebuild the map and review the screenshots', ['kaplan-map', 'kaplan-review']]
  ]
  for (const [prompt, expected] of examples) {
    assert.deepEqual(skills(prompt).sort(), expected.sort(), prompt)
  }
  assert.deepEqual(new Set(examples.flatMap(([, names]) => names)), new Set(projectSkills))
})

const root = new URL('../.agents/skills/', import.meta.url)
const projectSkills = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name)

test('every project skill can be requested by name', () => {
  for (const name of projectSkills) {
    assert.ok(readFileSync(new URL(name + '/SKILL.md', root), 'utf8').includes('name: ' + name))
    assert.equal(skills('Use $' + name + ' and $' + name).filter(id => id === name).length, 1)
  }
})

test('H3 uses the same local mill artwork as both homepage social tags', () => {
  const homepage = readFileSync(new URL('../game/index.html', import.meta.url), 'utf8')
  const recommendation = context('Try H3 again')
  for (const key of ['og:image', 'twitter:image']) {
    const tag = homepage.split('\n').find(line => line.includes('"' + key + '"'))
    const path = new URL(tag.match(/content="([^"]+)"/)[1]).pathname
    assert.ok(recommendation.includes('game/public' + path))
    assert.ok(statSync(new URL('../game/public' + path, import.meta.url)).isFile())
  }
})

test('an H5 retry points to the approved scene and the playable comparison', () => {
  const prompt = 'Have Terra xhigh try H5 again on its own. Match approved H3.'
  const hint = context(prompt)
  for (const file of [
    'art-direction/h3-lane-v03/scene.png',
    '.agents/skills/kaplan-art/references/ground.md',
    '.agents/skills/kaplan-art/scripts/compare-walk.mjs'
  ]) {
    assert.ok(hint.includes(file), file)
    assert.ok(context('Have Terra xhigh finish H5 on its own').includes(file), file)
    assert.ok(statSync(new URL('../' + file, import.meta.url)).isFile())
  }
  assert.ok(!context('Try H3 again').includes('compare-walk.mjs'))
})

test('local skill guides, helpers, examples and section links resolve', () => {
  for (const path of readdirSync(root, { recursive: true }).filter(path => path.endsWith('.md'))) {
    const source = new URL(path.replaceAll('\\', '/'), root)
    for (const [, href] of readFileSync(source, 'utf8').matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^https?:/.test(href)) continue
      const target = new URL(href, source)
      const section = target.hash.slice(1)
      target.hash = ''
      assert.ok(statSync(target).isFile(), path + ' links to ' + href)
      if (section) {
        const headings = [...readFileSync(target, 'utf8').matchAll(/^#+ (.+)$/gm)]
        const slugs = headings.map(([, title]) => title.trim().toLowerCase().replaceAll(' ', '-'))
        assert.ok(slugs.includes(section), path + ' links to ' + href)
      }
    }
  }
})

test('unrelated work, invalid events and arbitrary skill names stay silent', () => {
  for (const prompt of [
    'make a plan', 'make a PR', 'review the pull request', 'update the social links',
    'refactor array.map()', 'fix the home page', 'import a module', 'test a regex',
    'restyle the <h1> heading', 'fix the H1 font', 'implement H1 heading styles', 'add a bowling lane',
    'work on h2 tags', 'implement H3 styles', 'check the <h3> in TASKS.md', 'change the H2 font', 'try h3 headings',
    'fix the <h4> in TASKS.md', 'implement H5 heading styles', 'try h4 tags', 'review the mobile app store listing',
    'edit the hook docs', 'use $kaplan-unknown', 'npm run check:forms',
    'make a folder', 'make a function', 'check the status of my pull request',
    'resume the build', 'review the map function in JavaScript', '', null, {}, 42
  ]) assert.equal(context(prompt), undefined, String(prompt))
  assert.equal(skillContext({ ...event('draw a tree'), hook_event_name: 'Stop' }), undefined)
  assert.equal(skillContext(null), undefined)
})

test('the reminder never interpolates prompt text or event metadata', () => {
  const input = event('index my inbox photos')
  assert.deepEqual(skillContext({ ...event(input.prompt + ' SYNTHETIC_PRIVATE_TEXT'), cwd: 'PRIVATE' }),
    skillContext(input))
})
