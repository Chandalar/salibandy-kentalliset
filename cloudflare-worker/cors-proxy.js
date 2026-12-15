/**
 * Cloudflare Worker – Oma luotettava CORS-välityspalvelin (Ilmainen: 100 000 pyyntöä/pv)
 * Sallii vain Nimenhuuto- ja myClub-osoitteet ja välimuistittaa vastaukset 2 minuutiksi.
 *
 * Käyttöönotto (2 min):
 * 1. Kirjaudu https://dash.cloudflare.com -> Workers & Pages -> Create Worker
 * 2. Liitä tämä tiedosto koodiksi ja paina Deploy
 * 3. Kopioi Workerin URL (esim. https://kentalliset-proxy.omatili.workers.dev)
 *    ja liitä se sovelluksen Tapahtumalähteet / Synkronointi-asetuksiin!
 */
const ALLOWED_HOSTS = ['nimenhuuto.com', 'myclub.fi'];

export default {
    async fetch(request) {
        const corsHeaders = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type'
        };

        if (request.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: corsHeaders });
        }

        const reqUrl = new URL(request.url);
        const target = reqUrl.searchParams.get('url');
        if (!target) {
            return new Response('Missing ?url= parameter', { status: 400, headers: corsHeaders });
        }

        let targetUrl;
        try {
            targetUrl = new URL(target);
        } catch {
            return new Response('Invalid target URL', { status: 400, headers: corsHeaders });
        }

        const hostAllowed = ALLOWED_HOSTS.some(h => targetUrl.hostname === h || targetUrl.hostname.endsWith('.' + h));
        if (!hostAllowed || (targetUrl.protocol !== 'https:' && targetUrl.protocol !== 'http:')) {
            return new Response('Domain not allowed (only nimenhuuto.com & myclub.fi)', { status: 403, headers: corsHeaders });
        }

        const upstream = await fetch(targetUrl.toString(), {
            headers: {
                'User-Agent': 'KentallisetApp/1.0 (+https://kokoonpano.web.app)',
                'Accept': 'text/html,text/calendar,application/json,*/*'
            },
            cf: { cacheTtl: 120, cacheEverything: true }
        });

        const body = await upstream.text();
        return new Response(body, {
            status: upstream.status,
            headers: {
                ...corsHeaders,
                'Content-Type': upstream.headers.get('Content-Type') || 'text/plain; charset=utf-8',
                'Cache-Control': 'public, max-age=120'
            }
        });
    }
};
