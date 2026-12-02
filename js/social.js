/** Supported social networks. */
export const NETWORKS = Object.freeze([
  Object.freeze({ id: "instagram", label: "Instagram" }),
  Object.freeze({ id: "tiktok", label: "TikTok" }),
  Object.freeze({ id: "facebook", label: "Facebook" }),
  Object.freeze({ id: "youtube", label: "YouTube" }),
  Object.freeze({ id: "x", label: "X" }),
]);

/**
 * Site settings as edited in the CMS.
 * @typedef {{
 *   whatsapp: string,
 *   email: string,
 *   city: string,
 *   socials?: { network: string, handle: string }[]
 * }} Settings
 */

/** @type {Map<string, (handle: string) => string>} */
const PROFILE_URL_BUILDERS = new Map([
  ["instagram", (handle) => `https://instagram.com/${handle}`],
  ["tiktok", (handle) => `https://www.tiktok.com/@${handle}`],
  ["facebook", (handle) => `https://facebook.com/${handle}`],
  ["youtube", (handle) => `https://youtube.com/@${handle}`],
  ["x", (handle) => `https://x.com/${handle}`],
]);

/**
 * Builds a profile URL, or returns null for an unknown network.
 * @param {string} network
 * @param {string} handle
 * @returns {string | null}
 */
export function socialUrl(network, handle) {
  const buildUrl = PROFILE_URL_BUILDERS.get(network);
  if (!buildUrl) {
    return null;
  }
  return buildUrl(encodeURIComponent(handle));
}
