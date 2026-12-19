export function onRequestGet({ env }) {
  const ready = env.CORRECTIONS && env.TURNSTILE_SECRET && env.TURNSTILE_HOSTNAME
  return Response.json({ sitekey: ready && env.TURNSTILE_SITEKEY || null })
}
