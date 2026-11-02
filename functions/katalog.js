// File: functions/katalog.js

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  // Ambil parameter '?ui=' dari URL, default ke 'default'
  const ui = url.searchParams.get("ui") || "default";

  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    // 🚀 CACHE DURASI PANJANG: Browser 1 jam, Cloudflare Edge 30 Hari (2.592.000 detik)
    // 💡 Sangat aman karena cache akan di-purge otomatis via GitHub Actions saat ada artikel baru!
    "Cache-Control": "public, max-age=3600, s-maxage=2592000"
  };

  // Default kolom & limit pengaman
  let cols = "title, id, image, date, description, category";
  let limit = 50; 

  // 🎭 SQL ALIASING & LIMIT: Menyesuaikan output dan batasan ketat per UI
  switch (ui) {
    case 'homepage.ts':
      cols = "title, id, image, date, description, category";
      limit = 35; // 💡 Pas untuk 28+ artikel beranda
      break;
    case 'img.html':
      cols = "id AS title, image AS url, date, category";
      limit = 2000; // 💡 Cukup untuk menampung 1600+ og:image artikel
      break;
    case 'iposbrowser.ts':
      cols = "id AS slug, date, category";
      limit = 2000; // 💡 Memuat seluruh slug untuk pencocokan tanggal
      break;
    case 'pemandu.ts':
      cols = "title, id, image, description, category";
      limit = 2000; // 💡 Memuat data penuh untuk widget playground & related
      break;
    case 'sitemap.ts':
      cols = "title, id, date, description, category";
      limit = 2000; // 💡 Memuat seluruh arsip untuk sitemap & live search
      break;
    case 'related-grid':
      cols = "title, id, image, category";
      limit = 300; 
      break;
  }

  try {
    // 💡 Eksekusi query dengan limit spesifik yang aman dari "Full Table Dump" liar
    const { results } = await env.DB.prepare(`
      SELECT ${cols}
      FROM articles_fts
      ORDER BY date DESC
      LIMIT ?
    `).bind(limit).all();

    let finalResults = results;

    // ✂️ REPLIKASI ARTIKEL-LITE: Potong maksimal 30 artikel per kategori khusus
    if (ui === 'related-grid') {
      const categoryCounters = {};
      finalResults = results.filter(item => {
        const cat = item.category || 'lainnya';
        if (!categoryCounters[cat]) categoryCounters[cat] = 0;
        categoryCounters[cat]++;
        return categoryCounters[cat] <= 30;
      });
    }

    return new Response(JSON.stringify(finalResults), { headers });
  } catch (e) {
    console.error("Katalog D1 Error:", e.message);
    return new Response(JSON.stringify({ error: e.message }), { status: 500, headers });
  }
}
