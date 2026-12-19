export default async function submit(form, { env }) {
  const stone = form.get('stone')
  const message = form.get('message')
  if (typeof stone !== 'string' || !/^\d{1,5},\d{1,5}$/.test(stone) ||
      typeof message !== 'string' || !message.trim() || message.length > 1000)
    return new Response(null, { status: 400 })
  const person = form.get('person')
  if (person && (typeof person !== 'string' || !/^\d{1,3}$/.test(person)))
    return new Response(null, { status: 400 })
  const id = 'correction:' + new Date().toISOString() + ':' + crypto.randomUUID()
  await env.CORRECTIONS.put(id, JSON.stringify({ stone, person: person ? Number(person) : undefined, message: message.trim() }))
  return Response.json({ saved: true })
}
