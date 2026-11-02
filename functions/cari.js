// File: functions/cari.js (atau nama file endpoint search-mu)

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  const query = url.searchParams.get("q")?.trim();
  const page = parseInt(url.searchParams.get("page")) || 1;
  const limit = parseInt(url.searchParams.get("limit")) || 36;
  
  // 🛑 PENGAMAN HALAMAN: Batasi maksimal halaman sampai 50 untuk cegah bot mainkan offset ekstrem
  const safePage = Math.min(Math.max(page, 1), 50); 
  const offset = (safePage - 1) * limit;

  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    // 🚀 CACHE EDGE: Hasil pencarian yang sama akan disimpan di Cloudflare Edge selama 1 jam (3600 detik)
    // 💡 Artinya, kalau 100 orang mencari kata "linux", D1 hanya dieksekusi 1 kali! Sisanya gratis dari cache.
    "Cache-Control": "public, max-age=60, s-maxage=3600"
  };

  // 📦 Template "Jawaban Kosong"
  const emptyResponse = new Response(JSON.stringify({ results: [] }), { headers });

  // 🛑 PENGAMAN QUERY KOSONG / TERLALU PENDEK: Minimal 2 karakter agar tidak match ribuan baris pasaran
  if (!query || query.length < 2) return emptyResponse;

  try {
    // ================================================================
    // 🔥 SULAP QUERY FTS5
    // ================================================================
    const cleanQuery = query.replace(/[^a-zA-Z0-9\s]/g, ' ').trim();
    if (!cleanQuery) return emptyResponse;

    const ftsQuery = cleanQuery.split(/\s+/).map(word => `${word}*`).join(' ');

    const { results } = await env.DB.prepare(`
    SELECT title, id, category, image, date,
    snippet(articles_fts, 1, '<mark>', '</mark>', '...', 20) as snippet_text
    FROM articles_fts
    WHERE articles_fts MATCH ?
    ORDER BY rank
    LIMIT ? OFFSET ?
    `).bind(ftsQuery, limit, offset).all();

    return new Response(JSON.stringify({ results }), { headers });
  } catch (e) {
    // Log error untuk kebutuhan debug, lalu kembalikan respon kosong yang aman
    console.error("FTS5 Search Error:", e.message);
    return emptyResponse;
  }
}
