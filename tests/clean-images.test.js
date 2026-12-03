import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { inspectImage } from "./image-metadata.js";

const SCRIPT = resolve("scripts/clean-images.sh");

/**
 * @param {string} command
 * @returns {boolean}
 */
function available(command) {
  return spawnSync(command, ["-version"], { stdio: "ignore" }).status === 0;
}

const hasImageMagick = available("identify") && available("mogrify");
const creator = available("magick") ? "magick" : "convert";

/**
 * Builds an APP1 EXIF segment with a GPS latitude reference, enough to prove location data
 * is removed.
 * @returns {Buffer}
 */
function gpsExifSegment() {
  const tiff = Buffer.from([
    0x4d,
    0x4d,
    0x00,
    0x2a,
    0x00,
    0x00,
    0x00,
    0x08, // header, IFD0 at 8
    0x00,
    0x01,
    0x88,
    0x25,
    0x00,
    0x04,
    0x00,
    0x00,
    0x00,
    0x01,
    0x00,
    0x00,
    0x00,
    0x1a, // GPSInfo -> 26
    0x00,
    0x00,
    0x00,
    0x00, // end of IFD0
    0x00,
    0x01,
    0x00,
    0x01,
    0x00,
    0x02,
    0x00,
    0x00,
    0x00,
    0x02,
    0x4e,
    0x00,
    0x00,
    0x00, // GPSLatitudeRef "N"
    0x00,
    0x00,
    0x00,
    0x00, // end of GPS IFD
  ]);
  const payload = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const header = Buffer.from([0xff, 0xe1, 0x00, 0x00]);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([header, payload]);
}

/**
 * Creates a JPEG of the given size and injects the GPS EXIF segment right after the SOI marker.
 * @param {string} path
 * @param {string} size
 */
function writePhotoWithGps(path, size) {
  execFileSync(creator, ["-size", size, "gradient:red-blue", path]);
  const original = readFileSync(path);
  writeFileSync(
    path,
    Buffer.concat([original.subarray(0, 2), gpsExifSegment(), original.subarray(2)]),
  );
}

/** @param {string} dir */
function runCleaner(dir) {
  return execFileSync("bash", [SCRIPT, dir], { encoding: "utf8" });
}

test(
  "clean-images.sh strips GPS metadata, resizes big photos and is idempotent",
  { skip: !hasImageMagick && "ImageMagick (identify, mogrify) is not installed" },
  () => {
    const dir = mkdtempSync(join(tmpdir(), "clean-images-"));
    try {
      writePhotoWithGps(join(dir, "big photo.jpg"), "2400x1200");
      writePhotoWithGps(join(dir, "SMALL.JPG"), "400x300");
      for (const name of ["big photo.jpg", "SMALL.JPG"]) {
        assert.deepEqual(inspectImage(join(dir, name)).metadata, ["EXIF"], `${name} fixture`);
        const location = execFileSync(
          "identify",
          ["-format", "%[EXIF:GPSLatitudeRef]", join(dir, name)],
          {
            encoding: "utf8",
          },
        );
        assert.equal(location.trim(), "N", `${name} must carry GPS before cleaning`);
      }

      const firstRun = runCleaner(dir);
      assert.match(firstRun, /cleaned: .*big photo\.jpg/);
      assert.match(firstRun, /cleaned: .*SMALL\.JPG/);

      for (const name of ["big photo.jpg", "SMALL.JPG"]) {
        const info = inspectImage(join(dir, name));
        assert.deepEqual(info.metadata, [], `${name} still has metadata`);
        const location = execFileSync("identify", ["-format", "%[EXIF:*]", join(dir, name)], {
          encoding: "utf8",
        });
        assert.equal(location.trim(), "", `${name} still exposes EXIF`);
      }
      const resized = inspectImage(join(dir, "big photo.jpg"));
      assert.equal(Math.max(resized.width ?? 0, resized.height ?? 0), 1600);
      assert.deepEqual(
        [inspectImage(join(dir, "SMALL.JPG")).width, inspectImage(join(dir, "SMALL.JPG")).height],
        [400, 300],
        "small photos must not be enlarged",
      );

      assert.match(runCleaner(dir), /nothing to clean/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);

test(
  "clean-images.sh leaves an already clean photo untouched",
  { skip: !hasImageMagick && "ImageMagick (identify, mogrify) is not installed" },
  () => {
    const dir = mkdtempSync(join(tmpdir(), "clean-images-"));
    try {
      const source = join(dir, "source.jpg");
      execFileSync(creator, ["-size", "300x200", "gradient:green-yellow", "-strip", source]);
      const target = join(dir, "clean.jpg");
      copyFileSync(source, target);
      const before = readFileSync(target);
      rmSync(source);
      assert.match(runCleaner(dir), /nothing to clean/);
      assert.deepEqual(readFileSync(target), before);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
