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
      const response = await fetch(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`, {
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = Buffer.from(await response.arrayBuffer());
      if (data.length < 6 || data.length > 512 * 1024 || data.readUInt32LE(0) !== 0x00010000) throw new Error("invalid ICO");
      fs.writeFileSync(path.join(OUT, `${filename}.ico`), data);
      icons[host] = `/link-icons/${filename}.ico`;
    } catch (error) {
      console.warn(`[link-icons] ${host}: ${error.message}; omitting icon`);
    }
  }));

  return icons;
}
