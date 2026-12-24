import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { parse } from "yaml";
import { resolveImage } from "../src/lib/content-render.js";
import { ROOT, SRC_DIR, stripImageMetadataFromDist } from "./optimize-images.mjs";

export const localImages = path.resolve(ROOT, "../about-ogatomo-images/images");
const remote = "ssh://git@ssh.github.com:443/ogatomo21/about-ogatomo-images.git";
const host = "[ssh.github.com]:443 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl";

function download(dir, key) {
  fs.writeFileSync(path.join(dir, "id"), Buffer.from(key, "base64"), { mode: 0o600 });
  fs.writeFileSync(path.join(dir, "hosts"), host + "\n");
  try {
    execFileSync("git", ["clone", "--quiet", "--depth=1", "--branch=main", remote, "repo"], {
      cwd: dir, timeout: 90000,
      env: {
        ...process.env, IMAGE_TMP: dir.split(path.sep).join("/"), IMAGES_SSH_KEY_B64: "", GIT_TERMINAL_PROMPT: "0",
        GIT_SSH_COMMAND: "ssh -F /dev/null -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=15 " +
          '-o StrictHostKeyChecking=yes -o "UserKnownHostsFile=\\"$IMAGE_TMP/hosts\\"" -i "$IMAGE_TMP/id"',
      },
    });
  } finally {
    fs.unlinkSync(path.join(dir, "id"));
  }
  return path.join(dir, "repo/images");
}

export function imageNames() {
  const names = new Set(["header.jpg", "profile-ogp.png"]);
  for (const file of ["works", "events"]) {
    const items = parse(fs.readFileSync(path.join(ROOT, "src/data", file + ".yaml"), "utf8"));
    for (const item of items) {
      const url = resolveImage(item);
      if (url.startsWith("/images/")) names.add(url.slice(8));
    }
  }
  return names;
}

export async function prepareImages({ key = process.env.IMAGES_SSH_KEY_B64, fixtures = false } = {}) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "ogtm-images-"));
  try {
    const source = key && !fixtures ? download(temp, key) : localImages;
    const clean = path.join(temp, "clean");
    if (!fixtures && !fs.existsSync(source)) {
      throw new Error("画像原本がありません。README の手順で about-ogatomo-images を取得してください。");
    }
    for (const name of imageNames()) {
      if (!/^(works\/)?[^/\\:]+\.(png|jpe?g|webp)$/i.test(name)) throw new Error("Invalid image path: " + name);
      const dest = path.join(clean, name);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (fixtures) {
        await sharp({ create: { width: 960, height: 540, channels: 3, background: "#7086bd" } }).toFile(dest);
      } else {
        const file = path.join(source, name);
        if (fs.realpathSync(file) !== path.join(fs.realpathSync(source), name) || !fs.lstatSync(file).isFile()) throw new Error("Invalid source: " + name);
        fs.copyFileSync(file, dest);
      }
    }
    await stripImageMetadataFromDist(clean);
    const out = path.dirname(SRC_DIR);
    fs.rmSync(out, { recursive: true, force: true });
    const assets = path.join(ROOT, "public");
    fs.cpSync(assets, out, { recursive: true, filter: file => file !== path.join(assets, "images") });
    fs.cpSync(clean, SRC_DIR, { recursive: true });
    console.log("[images] prepared " + (fixtures ? "PR fixtures" : key ? "private repository" : "local images"));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await prepareImages({ fixtures: process.argv.includes("--fixtures") });
}
