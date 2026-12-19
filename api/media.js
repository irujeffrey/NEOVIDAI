module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  const query = new URL(req.url, 'http://localhost').searchParams.get('q');
  if (!query || !query.trim()) return res.status(400).json({ error: 'A search query is required.' });
  if (query.length > 120) return res.status(400).json({ error: 'Keep media searches under 120 characters.' });
  if (!process.env.PIXABAY_API_KEY) return res.status(200).json({ source: 'demo', items: [] });
  const { getUser } = require('./_lib/supabase');
  let session;
  try { session = await getUser(req, res); }
  catch (error) { return res.status(503).json({ error: error.message }); }
  if (!session) return res.status(401).json({ error: 'Sign in before searching paid stock media.' });
  try {
    const params = new URLSearchParams({ key: process.env.PIXABAY_API_KEY, q: query, safesearch: 'true', per_page: '6', order: 'popular' });
    const [imagesResponse, videosResponse] = await Promise.all([
      fetch(`https://pixabay.com/api/?${params}`),
      fetch(`https://pixabay.com/api/videos/?${params}`)
    ]);
    const images = await imagesResponse.json();
    const videos = await videosResponse.json();
    return res.status(200).json({ source: 'pixabay', items: [
      ...(images.hits || []).slice(0, 4).map((item) => ({ type: 'image', preview: item.webformatURL, url: item.largeImageURL, page: item.pageURL, author: item.user })),
      ...(videos.hits || []).slice(0, 2).map((item) => ({ type: 'video', preview: item.videos?.tiny?.thumbnail || item.videos?.small?.thumbnail, url: item.videos?.medium?.url || item.videos?.small?.url, page: item.pageURL, author: item.user }))
    ] });
  } catch (error) {
    return res.status(502).json({ error: error.message || 'Pixabay search failed.' });
  }
};
