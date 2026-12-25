const endpoint = "https://api.github.com/search/commits?q=author%3Aogatomo21+is%3Apublic&sort=committer-date&order=desc&per_page=1";
let cache;

export function publicCommit(item) {
  const repo = item?.repository?.full_name;
  const message = item?.commit?.message?.split(/\r?\n/)[0].trim();
  const date = item?.commit?.committer?.date;
  if (!message || !Number.isFinite(Date.parse(date)) || item.repository.private !== false ||
      !/^[\w.-]+\/[\w.-]+$/.test(repo) || !/^[a-f0-9]{40}$/.test(item.sha)) return null;
  return { repo, message: message.slice(0, 180), date, sha: item.sha };
}

export async function activityResponse() {
  if (!cache || Date.now() >= cache.expires) {
    try {
      const response = await fetch(endpoint, {
        headers: { Accept: "application/vnd.github+json", "User-Agent": "about-ogatomo" },
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw new Error("GitHub unavailable");
      const data = publicCommit((await response.json()).items?.[0]);
      cache = { data, expires: Date.now() + 300000 };
    } catch {
      cache = { data: null, expires: Date.now() + 60000 };
    }
  }
  return Response.json(cache.data, { headers: { "Cache-Control": "public, max-age=60" } });
}