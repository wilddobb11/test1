import { buildElement } from "../dom.js";
import { NETWORKS, socialUrl } from "../social.js";

/** @typedef {import("../social.js").Settings} Settings */

/**
 * Builds a contact card link.
 * @param {string} href
 * @param {string} label
 * @param {string} value
 * @param {boolean} isExternal
 * @returns {HTMLElement}
 */
function buildCard(href, label, value, isExternal) {
  const props = { href };
  if (isExternal) {
    Object.assign(props, { target: "_blank", rel: "noopener noreferrer" });
  }
  return buildElement(
    "a",
    props,
    buildElement("small", { text: label }),
    buildElement("span", { text: value }),
  );
}

/**
 * Builds an icon-only link to a social profile.
 * @param {string} networkId
 * @param {string} label
 * @param {string} url
 * @returns {HTMLElement}
 */
function buildIconLink(networkId, label, url) {
  return buildElement(
    "a",
    { href: url, target: "_blank", rel: "noopener noreferrer", "aria-label": label },
    buildElement("img", { src: `assets/icons/${networkId}.svg`, alt: "", width: 22, height: 22 }),
  );
}

/**
 * Renders the contact cards and the social icon links.
 * @param {Settings} settings
 * @param {{ contactEl: HTMLElement, socialEls: HTMLElement[] }} targets
 * @returns {void}
 */
export function renderContact(settings, { contactEl, socialEls }) {
  contactEl.replaceChildren(
    buildCard(`https://wa.me/${settings.whatsapp}`, "WhatsApp", `+${settings.whatsapp}`, true),
    buildCard(`mailto:${settings.email}`, "Correo", settings.email, false),
    buildCard("#contacto", "Ubicación", settings.city, false),
  );
  // The CMS may drop the list when every network is deleted.
  const socials = Array.isArray(settings.socials) ? settings.socials : [];
  for (const { network, handle } of socials) {
    const networkInfo = NETWORKS.find((candidate) => candidate.id === network);
    const url = socialUrl(network, handle);
    if (!networkInfo || !url) {
      continue;
    }
    contactEl.append(buildCard(url, networkInfo.label, `@${handle}`, true));
    for (const socialEl of socialEls) {
      socialEl.append(buildIconLink(networkInfo.id, networkInfo.label, url));
    }
  }
}
