const json = (data, status = 200) => Response.json(data, { status });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.replace(/\/$/, "") !== "/api/drive") {
      return env.ASSETS.fetch(req);
    }
    if (req.method !== "GET") return json({ error: "Method not allowed." }, 405);

    const folderId = url.searchParams.get("folder");
    if (!folderId || !/^[a-zA-Z0-9_-]+$/.test(folderId)) {
      return json({ error: "Link folder tidak valid." }, 400);
    }

    const apiKey = env.GOOGLE_DRIVE_API_KEY;
    if (!apiKey) return json({ error: "API key belum diatur di server." }, 500);

    const files = [];
    let pageToken = "";

    do {
      const params = new URLSearchParams({
        q: `'${folderId}' in parents and mimeType contains 'image/' and trashed=false`,
        fields: "nextPageToken,files(id,name)",
        pageSize: "1000",
        orderBy: "name",
        key: apiKey,
      });
      if (pageToken) params.set("pageToken", pageToken);

      const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`);
      if (!res.ok) {
        const message =
          res.status === 404 || res.status === 403
            ? "Folder tidak ditemukan atau belum diatur 'Anyone with the link'."
            : "Gagal mengambil folder dari Google Drive.";
        return json({ error: message }, res.status);
      }

      const data = await res.json();
      files.push(...(data.files ?? []));
      pageToken = data.nextPageToken ?? "";
    } while (pageToken);

    return json({ files });
  },
};
