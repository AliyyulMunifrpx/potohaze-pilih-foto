const ID = /^[a-zA-Z0-9_-]+$/;
const fail = (error, status) => Response.json({ error }, { status });

async function listFolder(folderId, key) {
  const files = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and mimeType contains 'image/' and trashed=false`,
      fields: "nextPageToken,files(id,name)",
      pageSize: "1000",
      orderBy: "name",
      key,
    });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`);
    if (!res.ok) return null;
    const data = await res.json();
    files.push(...(data.files ?? []));
    pageToken = data.nextPageToken ?? "";
  } while (pageToken);
  return files;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/$/, "");
    if (path !== "/api/drive" && path !== "/api/photo") return env.ASSETS.fetch(req);

    const key = env.GOOGLE_DRIVE_API_KEY;
    if (!key) return fail("API key belum diatur di server.", 500);

    const folder = url.searchParams.get("folder") ?? "";
    if (!ID.test(folder)) return fail("Link folder tidak valid.", 400);

    const files = await listFolder(folder, key);
    if (!files) return fail("Folder tidak ditemukan atau belum publik.", 404);
    if (path === "/api/drive") return Response.json({ files });

    // hanya foto di folder ini yang boleh diambil
    const id = url.searchParams.get("id");
    if (!files.some((f) => f.id === id)) return fail("Foto tidak ditemukan.", 404);

    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=${key}`,
    );
    if (!res.ok) return fail("Gagal mengambil foto.", 502);
    return new Response(res.body, {
      headers: { "Content-Type": res.headers.get("Content-Type") ?? "image/jpeg" },
    });
  },
};
