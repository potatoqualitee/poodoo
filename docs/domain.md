# Checking poodoo.town

[Poodoo Prairie](https://poodoo.town/) runs on the `poodoo-town` Worker. Keep the Worker-managed DNS record at the root. Cloudflare’s [Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) handle DNS and certificates. A Pages CNAME would conflict at that hostname. The [Pages mirror](https://poodoo-9ar.pages.dev/) has its own address.

## Check DNS

Compare Google, Cloudflare and the computer’s configured resolver from PowerShell.

```powershell
Resolve-DnsName poodoo.town -Type A -Server 8.8.8.8 -DnsOnly
Resolve-DnsName poodoo.town -Type A -Server 1.1.1.1 -DnsOnly
Resolve-DnsName poodoo.town -Type A -DnsOnly
```

Google can have a fresh answer while Cloudflare’s public resolver still remembers an earlier `NXDOMAIN` (name missing). Each resolver caches failures independently. The SOA record’s remaining TTL in a negative answer estimates when that cached result expires. Changing the new record’s TTL cannot shorten that wait. See [Cloudflare’s negative caching guide](https://developers.cloudflare.com/dns/troubleshooting/dns-issues/).

If answers disagree, [check the delegation](https://developers.cloudflare.com/dns/zone-setups/troubleshooting/pending-nameservers/). Where `dig` is available, run `dig +trace poodoo.town NS`. Compare the nameservers listed by the `.town` parent with the pair assigned in Cloudflare. If they differ, investigate registration and delegation. If they agree, query each assigned server directly with `Resolve-DnsName poodoo.town -Type A -Server <assigned-server>`. If both answer, recheck public DNS after the negative cache expires.

## Check HTTPS and the game

Run `curl.exe -fsSI https://poodoo.town/`. If only local DNS is stale, substitute a fresh public A answer for `<address>` in `curl.exe -fsSI --resolve poodoo.town:443:<address> https://poodoo.town/`. This [selects the address for one request](https://curl.se/docs/manpage.html#--resolve) while retaining [certificate verification](https://curl.se/docs/sslcerts.html) for the domain.

A [TLS handshake error](https://developers.cloudflare.com/ssl/troubleshooting/err-ssl-protocol-error/) can have several causes. Check **SSL/TLS → Edge Certificates** for the domain’s actual status. For a full zone, Cloudflare gives [Universal SSL](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/enable-universal-ssl/) an expected issuance window of 15 minutes to 24 hours after activation. Investigate an explicit validation failure immediately. If no certificate has appeared after 24 hours, follow [Cloudflare’s SSL troubleshooting guidance](https://developers.cloudflare.com/ssl/troubleshooting/general-ssl-errors/).

Once normal HTTPS works, run `npm run test:live` from the repo root. The [live tests](../playwright.live.config.ts) exercise the title, town map and cemetery zoom on both hosts at desktop and mobile sizes.
