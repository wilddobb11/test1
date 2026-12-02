/**
 * Builds a DOM element without innerHTML. All text goes in as textContent, which prevents XSS.
 * Props: `class` sets the class name, `text` sets textContent, `on<event>` adds a listener and
 * anything else is set as an attribute.
 * @param {string} tag
 * @param {Record<string, unknown>} [props]
 * @param {...(Node | string | null | false)} children
 * @returns {HTMLElement}
 */
export function buildElement(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name === "class") {
      element.className = String(value);
    } else if (name === "text") {
      element.textContent = String(value);
    } else if (name.startsWith("on")) {
      element.addEventListener(name.slice(2), /** @type {EventListener} */ (value));
    } else {
      element.setAttribute(name, String(value));
    }
  }
  for (const child of children) {
    if (child) {
      element.append(child);
    }
  }
  return element;
}
