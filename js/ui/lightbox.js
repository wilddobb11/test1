/** @typedef {import("../catalog.js").Product} Product */

/**
 * Wires the lightbox element: photo stepping, focus trap and focus restore.
 * Expects `.lb-close`, `.prev`, `.next`, `img` and `.lb-cap` inside the root.
 * @param {HTMLElement} rootEl
 * @returns {{ open: (product: Product) => void }}
 */
export function createLightbox(rootEl) {
  const closeButton = /** @type {HTMLButtonElement} */ (rootEl.querySelector(".lb-close"));
  const prevButton = /** @type {HTMLButtonElement} */ (rootEl.querySelector(".prev"));
  const nextButton = /** @type {HTMLButtonElement} */ (rootEl.querySelector(".next"));
  const imageEl = /** @type {HTMLImageElement} */ (rootEl.querySelector("img"));
  const captionEl = /** @type {HTMLElement} */ (rootEl.querySelector(".lb-cap"));

  /** @type {Product | null} */
  let currentProduct = null;
  let photoIndex = 0;
  /** @type {HTMLElement | null} */
  let opener = null;

  rootEl.setAttribute("role", "dialog");
  rootEl.setAttribute("aria-modal", "true");
  rootEl.setAttribute("aria-label", "Fotos del producto");

  function showPhoto() {
    if (!currentProduct) {
      return;
    }
    const photoCount = currentProduct.images.length;
    imageEl.src = currentProduct.images[photoIndex];
    imageEl.alt = currentProduct.name;
    if (photoCount > 1) {
      captionEl.textContent = `${currentProduct.name} (${photoIndex + 1}/${photoCount})`;
    } else {
      captionEl.textContent = currentProduct.name;
    }
    prevButton.hidden = photoCount < 2;
    nextButton.hidden = photoCount < 2;
  }

  /** @param {number} direction */
  function step(direction) {
    if (!currentProduct) {
      return;
    }
    const photoCount = currentProduct.images.length;
    photoIndex = (photoIndex + direction + photoCount) % photoCount;
    showPhoto();
  }

  function close() {
    rootEl.hidden = true;
    currentProduct = null;
    if (opener) {
      opener.focus();
      opener = null;
    }
  }

  /** @returns {HTMLButtonElement[]} */
  function visibleButtons() {
    return [closeButton, prevButton, nextButton].filter((button) => !button.hidden);
  }

  /** @param {KeyboardEvent} event */
  function trapTab(event) {
    const buttons = visibleButtons();
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    const active = document.activeElement;
    const focusOutside = !buttons.includes(/** @type {HTMLButtonElement} */ (active));
    if (event.shiftKey && (active === first || focusOutside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || focusOutside)) {
      event.preventDefault();
      first.focus();
    }
  }

  closeButton.addEventListener("click", close);
  prevButton.addEventListener("click", () => step(-1));
  nextButton.addEventListener("click", () => step(1));
  rootEl.addEventListener("click", (event) => {
    if (event.target === rootEl) {
      close();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (rootEl.hidden) {
      return;
    }
    if (event.key === "Escape") {
      close();
    } else if (event.key === "ArrowLeft") {
      step(-1);
    } else if (event.key === "ArrowRight") {
      step(1);
    } else if (event.key === "Tab") {
      trapTab(event);
    }
  });

  return {
    open(product) {
      opener = /** @type {HTMLElement | null} */ (document.activeElement);
      currentProduct = product;
      photoIndex = 0;
      showPhoto();
      rootEl.hidden = false;
      closeButton.focus();
    },
  };
}
