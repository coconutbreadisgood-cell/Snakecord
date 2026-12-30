export const giphyKey = process.env.REACT_APP_GIPHY_KEY || '';

/** Chat shows a picture only for GIPHY links and our own uploads; other links stay as text. */
export const isMediaUrl = (text: string) =>
  /^https:\/\/(media\d*|i)\.giphy\.com\/[^\s"'<>]+\.(gif|webp)(\?[^\s"'<>]*)?$/.test(text) ||
  (text.indexOf(`${process.env.REACT_APP_SUPABASE_URL}/storage/v1/object/public/avatars/`) === 0 && !/[\s"'<>]/.test(text));

export const findGifs = async (q: string): Promise<{ url: string; title: string }[]> => {
  const path = q.trim() ? `search?q=${encodeURIComponent(q.trim())}&` : 'trending?';
  const res = await fetch(`https://api.giphy.com/v1/gifs/${path}api_key=${giphyKey}&limit=24&rating=pg-13`);
  if (!res.ok) throw new Error(res.status === 429 ? 'GIPHY limit reached, try again in an hour' : 'GIF search failed');
  const body = await res.json();
  return body.data.map((g: any) => ({ url: g.images.fixed_height.url, title: g.title }));
};
