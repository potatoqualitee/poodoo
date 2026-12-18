// Pages Function wrapper. Only pass verified form data to the submission handler.
export function protectedPost(action, submit) {
  return async context => {
    const { request, env } = context
    const deny = () => new Response('Verification failed', { status: 403 })
    if (!env.TURNSTILE_SECRET || !env.TURNSTILE_HOSTNAME) return deny()
    let form
    try {
      form = await request.formData()
      const tokens = form.getAll('cf-turnstile-response')
      const [response] = tokens
      if (tokens.length !== 1 || typeof response !== 'string' || !response.trim() || response.length > 2048) return deny()
      const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response }),
        redirect: 'error',
        signal: AbortSignal.timeout(8000)
      })
      if (!result.ok) return deny()
      const data = await result.json()
      if (data.success !== true || data.action !== action || data.hostname !== env.TURNSTILE_HOSTNAME) return deny()
    } catch {
      return deny()
    }
    form.delete('cf-turnstile-response')
    return submit(form, context)
  }
}
