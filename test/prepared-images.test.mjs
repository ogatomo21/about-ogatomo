import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { SRC_DIR } from "../scripts/optimize-images.mjs";
import { imageNames } from "../scripts/prepare-images.mjs";

test("only referenced images are prepared, without EXIF, orientation, XMP or IPTC", async () => {
  const files = fs.readdirSync(SRC_DIR, { recursive: true })
    .filter(name => fs.statSync(path.join(SRC_DIR, name)).isFile())
    .map(name => name.split(path.sep).join("/"));
  assert.deepEqual(new Set(files), imageNames());
  for (const name of files) {
    const metadata = await sharp(path.join(SRC_DIR, name)).metadata();
    for (const field of ["exif", "xmp", "iptc", "orientation"]) {
      assert.equal(metadata[field], undefined, name + " " + field);
    }
  }
});
