import { onRequestGet } from '../functions/api/correction-config.js'
import { onRequestPost } from '../functions/api/correction.js'

export default {
  fetch(request, env) {
    const path = new URL(request.url).pathname
    if (path === '/api/correction-config' && request.method === 'GET') return onRequestGet({ env })
    if (path === '/api/correction' && request.method === 'POST') return onRequestPost({ request, env })
    return new Response(null, { status: 404 })
  }
}
