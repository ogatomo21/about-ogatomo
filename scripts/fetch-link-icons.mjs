import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, ".tmp", "link-icons");

export async function fetchLinkIcons() {
  const links = parse(fs.readFileSync(path.join(ROOT, "src/data/links.yaml"), "utf8")) || [];
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const icons = {};
  const hosts = [...new Set(links.map(({ url }) => new URL(url).hostname))];

  await Promise.all(hosts.map(async (host) => {
    const filename = host.replace(/[^a-z0-9.-]/gi, "_");
    try {
      const response = await fetch(host === "instagram.com"
        ? "https://www.google.com/s2/favicons?domain=instagram.com&sz=64"
        : `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`, {
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = Buffer.from(await response.arrayBuffer());
      const ext = data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ? "png"
        : data.length >= 6 && data.readUInt32LE(0) === 0x00010000 ? "ico" : null;
      if (!ext || data.length > 512 * 1024) throw new Error("invalid icon");
      fs.writeFileSync(path.join(OUT, `${filename}.${ext}`), data);
      icons[host] = `/link-icons/${filename}.${ext}`;
    } catch (error) {
      console.warn(`[link-icons] ${host}: ${error.message}; omitting icon`);
    }
  }));

  return icons;
}
