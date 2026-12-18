// Keep old shared links and cached preview URLs working without a second gallery.
export default {
  fetch(request) {
    const url = new URL(request.url)
    if (!/^\/sampler(?:\/(?:social(?:-v07)?\.png)?)?$/.test(url.pathname)) {
      return new Response('Not found', { status: 404 })
    }
    url.pathname = url.pathname.replace(/^\/sampler/, '/sample').replace(/\/$/, '')
    return Response.redirect(url, 301)
  }
}
