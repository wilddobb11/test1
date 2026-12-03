import { readFileSync } from "node:fs";

/**
 * Reads the pixel size and flags embedded metadata (EXIF, XMP) of a JPEG, PNG or WebP file.
 * Only the container structure is parsed, so no image library is needed.
 * @param {string} path
 * @returns {{ format: string, width: number | null, height: number | null, metadata: string[] }}
 */
export function inspectImage(path) {
  const bytes = readFileSync(path);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    return inspectJpeg(bytes);
  }
  if (bytes.subarray(1, 4).toString("latin1") === "PNG") {
    return inspectPng(bytes);
  }
  if (bytes.subarray(0, 4).toString("latin1") === "RIFF") {
    return inspectWebp(bytes);
  }
  return { format: "unknown", width: null, height: null, metadata: [] };
}

/** @param {Buffer} bytes */
function inspectJpeg(bytes) {
  const metadata = [];
  let width = null;
  let height = null;
  let offset = 2;
  while (offset + 4 <= bytes.length && bytes[offset] === 0xff) {
    const marker = bytes[offset + 1];
    if (marker === 0xda) {
      break;
    }
    const length = bytes.readUInt16BE(offset + 2);
    const payload = bytes.subarray(offset + 4, offset + 2 + length);
    if (marker === 0xe1 && payload.subarray(0, 4).toString("latin1") === "Exif") {
      metadata.push("EXIF");
    } else if (
      marker === 0xe1 &&
      payload.toString("latin1").startsWith("http://ns.adobe.com/xap")
    ) {
      metadata.push("XMP");
    } else if (marker === 0xed) {
      metadata.push("IPTC/Photoshop");
    }
    const isFrameHeader = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrameHeader) {
      height = payload.readUInt16BE(1);
      width = payload.readUInt16BE(3);
    }
    offset += 2 + length;
  }
  return { format: "jpeg", width, height, metadata };
}

/** @param {Buffer} bytes */
function inspectPng(bytes) {
  const metadata = [];
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.subarray(offset + 4, offset + 8).toString("latin1");
    if (type === "eXIf") {
      metadata.push("EXIF");
    }
    if (
      type === "iTXt" &&
      bytes.subarray(offset + 8, offset + 8 + length).includes("XML:com.adobe.xmp")
    ) {
      metadata.push("XMP");
    }
    offset += 12 + length;
  }
  return { format: "png", width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), metadata };
}

/** @param {Buffer} bytes */
function inspectWebp(bytes) {
  const metadata = [];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = bytes.subarray(offset, offset + 4).toString("latin1");
    const length = bytes.readUInt32LE(offset + 4);
    if (type === "EXIF") {
      metadata.push("EXIF");
    } else if (type === "XMP ") {
      metadata.push("XMP");
    }
    offset += 8 + length + (length % 2);
  }
  return { format: "webp", width: null, height: null, metadata };
}
