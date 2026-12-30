// Song search. Keeps the YouTube API key on the server; only signed-in users may call it.
// Deploy with verify_jwt off: the function checks the user itself.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const decode = (s: string) =>
  s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  // Own auth check: ask Supabase Auth who this token belongs to
  const user = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
    headers: {
      Authorization: req.headers.get('Authorization') ?? '',
      apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    }
  });
  if (!user.ok) return reply({ error: 'Sign in first' }, 401);

  const key = Deno.env.get('YOUTUBE_API_KEY');
  if (!key) return reply({ error: 'Song search is not set up yet (no YouTube API key)' });

  const body = await req.json().catch(() => ({}));
  const q = String(body.q ?? '').trim().slice(0, 100);
  if (!q) return reply({ results: [] });

  const params = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '6', q, key });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
  const data = await res.json();
  if (!res.ok) {
    const reason = data?.error?.errors?.[0]?.reason ?? '';
    console.error('YouTube search failed', res.status, reason);
    return reply({
      error:
        reason.includes('quota') || res.status === 429
          ? 'Out of searches for today. Paste a link instead.'
          : 'YouTube search failed. Check the API key.'
    });
  }
  return reply({
    results: (data.items ?? []).map((i: any) => ({
      videoId: i.id.videoId,
      title: decode(i.snippet.title),
      channel: decode(i.snippet.channelTitle)
    }))
  });
});
