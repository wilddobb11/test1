// ====== CONFIGURACIÓN: cambia estos datos por los tuyos ======
const CONFIG = Object.freeze({
  whatsapp: "573000000000",          // número con código de país, sin + ni espacios
  email: "contacto@wildinscription.com",
  instagram: "wildinscription",      // usuario sin @
  ciudad: "Tu ciudad, País",
});
// =============================================================

(() => {
  "use strict";

  // Anti-clickjacking (complemento al CSP, que por meta no admite frame-ancestors)
  if (window.top !== window.self) {
    try { window.top.location = window.self.location; } catch (_) { document.documentElement.hidden = true; }
  }

  const $ = (s) => document.querySelector(s);
  const fmt = (n) => "$" + n.toLocaleString("es-CO");
  const MAX_QTY = 50;
  const COOLDOWN_MS = 30000;

  // Construye elementos SIN innerHTML: todo texto entra como textContent (anti-XSS).
  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    kids.forEach((c) => c && n.append(c));
    return n;
  }

  // El carrito guarda SOLO id -> cantidad. Los precios se leen siempre del catálogo congelado.
  const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
  const cart = new Map();

  // ---------- Validaciones ----------
  const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,24}$/;
  const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'-]{1,59}$/u;
  // Quita caracteres de control (evita inyección de saltos de línea en cabeceras de correo)
  const clean = (s) => s.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();

  function validEmail(v) {
    return v.length <= 254 && !v.includes("..") && !v.startsWith(".") && v.split("@")[0].length <= 64 && EMAIL_RE.test(v);
  }
  function validPhone(v) {
    const d = v.replace(/[\s().-]/g, "").replace(/^\+/, "");
    return /^\d{7,15}$/.test(d);
  }
  function validateForm(f) {
    const nombre = clean(f.nombre.value);
    const contacto = clean(f.contacto.value);
    const detalles = f.detalles.value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
    if (!NAME_RE.test(nombre)) return { error: "Escribe un nombre válido (solo letras, 2 a 60 caracteres)." };
    if (contacto.includes("@") ? !validEmail(contacto) : !validPhone(contacto))
      return { error: "Escribe un correo válido (nombre@dominio.com) o un teléfono de 7 a 15 dígitos." };
    if (detalles.length > 1000) return { error: "Los detalles no pueden superar 1000 caracteres." };
    if (!cart.size && !detalles) return { error: "Agrega productos o describe tu pedido." };
    return { nombre, contacto, detalles };
  }

  // ---------- Galería ----------
  const cats = ["Todos", ...new Set(PRODUCTS.map((p) => p.cat))];
  let activeCat = "Todos";

  function renderFilters() {
    const box = $("#filters");
    box.replaceChildren();
    cats.forEach((c) => {
      box.append(el("button", {
        class: "chip", type: "button", text: c, "aria-pressed": String(c === activeCat),
        onclick: () => { activeCat = c; renderFilters(); renderGrid(); },
      }));
    });
  }

  function renderGrid() {
    const grid = $("#grid");
    grid.replaceChildren();
    PRODUCTS.forEach((p) => {
      if (activeCat !== "Todos" && p.cat !== activeCat) return;
      const meta = [p.weight, p.time && p.time + " h"].filter(Boolean).join(" · ");
      const thumb = el("button", { class: "thumb", type: "button", "aria-label": "Ver fotos de " + p.name, onclick: () => openLightbox(p.id) },
        el("img", { src: `img/${p.img[0]}.jpg`, alt: p.name, loading: "lazy" }),
        p.img.length > 1 && el("span", { class: "badge", text: p.img.length + " fotos" }));
      grid.append(el("article", { class: "card" }, thumb,
        el("div", { class: "info" },
          el("h3", { text: p.name }),
          meta && el("span", { class: "meta", text: meta }),
          el("span", { class: "price", text: p.price ? fmt(p.price) : "Consultar precio" }),
          el("button", { class: "btn small", type: "button", text: "Agregar al pedido", onclick: () => changeQty(p.id, 1) }))));
    });
  }

  // ---------- Lightbox ----------
  let lbProduct = null, lbIndex = 0;
  const lb = $("#lightbox");
  function showLb() {
    const p = byId.get(lbProduct);
    lb.querySelector("img").src = `img/${p.img[lbIndex]}.jpg`;
    lb.querySelector("img").alt = p.name;
    lb.querySelector(".lb-cap").textContent = p.img.length > 1 ? `${p.name} (${lbIndex + 1}/${p.img.length})` : p.name;
    lb.querySelectorAll(".lb-nav").forEach((b) => (b.hidden = p.img.length < 2));
  }
  function openLightbox(id) { lbProduct = id; lbIndex = 0; showLb(); lb.hidden = false; }
  function step(d) { const n = byId.get(lbProduct).img.length; lbIndex = (lbIndex + d + n) % n; showLb(); }
  lb.querySelector(".lb-close").addEventListener("click", () => (lb.hidden = true));
  lb.querySelector(".prev").addEventListener("click", () => step(-1));
  lb.querySelector(".next").addEventListener("click", () => step(1));
  lb.addEventListener("click", (e) => { if (e.target === lb) lb.hidden = true; });
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") lb.hidden = true;
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });

  // ---------- Pedido ----------
  function changeQty(id, d) {
    if (!byId.has(id)) return;                       // ignora ids que no existen en el catálogo
    const q = Math.min(MAX_QTY, (cart.get(id) || 0) + d);
    q > 0 ? cart.set(id, q) : cart.delete(id);
    renderCart();
  }

  function cartTotal() {
    let total = 0;
    cart.forEach((q, id) => { const p = byId.get(id); if (p && p.price) total += p.price * q; });
    return total;
  }

  function renderCart() {
    const list = $("#cartList");
    list.replaceChildren();
    let count = 0;
    cart.forEach((q, id) => {
      const p = byId.get(id);
      count += q;
      list.append(el("li", {},
        el("span", { class: "nm", text: p.name + (p.price ? "" : " (consultar)") }),
        el("button", { type: "button", "aria-label": "Quitar uno", text: "−", onclick: () => changeQty(id, -1) }),
        el("span", { text: String(q) }),
        el("button", { type: "button", "aria-label": "Agregar uno", text: "+", onclick: () => changeQty(id, 1) })));
    });
    $("#cartEmpty").hidden = cart.size > 0;
    $("#cartTotal").textContent = fmt(cartTotal());
    $("#cartCount").hidden = count === 0;
    $("#cartCount").textContent = String(count);
  }

  function buildMessage(v) {
    const lines = ["Hola, quiero hacer un pedido en Wild Inscription.", "", `Nombre: ${v.nombre}`, `Contacto: ${v.contacto}`];
    if (cart.size) {
      lines.push("", "Productos:");
      cart.forEach((q, id) => lines.push(`- ${q} x ${byId.get(id).name}`));
      // El total se recalcula desde el catálogo congelado, nunca desde el DOM.
      lines.push(`Total estimado: ${fmt(cartTotal())} (sujeto a confirmación)`);
    }
    if (v.detalles) lines.push("", "Detalles:", v.detalles);
    return lines.join("\n");
  }

  let via = "whatsapp";
  document.querySelectorAll("#orderForm button[type=submit]").forEach((b) => b.addEventListener("click", () => { via = b.dataset.via; }));
  let lastSent = 0;
  $("#orderForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target, msg = $("#formMsg");
    if (f.website.value) return;                                  // honeypot: los bots lo rellenan
    const wait = COOLDOWN_MS - (Date.now() - lastSent);
    if (wait > 0) { msg.textContent = `Espera ${Math.ceil(wait / 1000)} s antes de enviar otro pedido.`; return; }
    const v = validateForm(f);
    if (v.error) { msg.textContent = v.error; return; }
    msg.textContent = "";
    lastSent = Date.now();
    const text = encodeURIComponent(buildMessage(v));
    const url = via === "whatsapp"
      ? `https://wa.me/${CONFIG.whatsapp}?text=${text}`
      : `mailto:${CONFIG.email}?subject=${encodeURIComponent("Pedido Wild Inscription")}&body=${text}`;
    window.open(url, "_blank", "noopener,noreferrer");
  });

  // ---------- Contacto ----------
  const box = $("#contactBox");
  const link = (href, label, value, ext) => el("a", { href, ...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {}) },
    el("small", { text: label }), el("span", { text: value }));
  box.append(
    link(`https://wa.me/${CONFIG.whatsapp}`, "WhatsApp", "+" + CONFIG.whatsapp, true),
    link(`mailto:${CONFIG.email}`, "Correo", CONFIG.email, false),
    link(`https://instagram.com/${CONFIG.instagram}`, "Instagram", "@" + CONFIG.instagram, true),
    link("#contacto", "Ubicación", CONFIG.ciudad, false));

  $("#year").textContent = String(new Date().getFullYear());
  renderFilters();
  renderGrid();
  renderCart();
})();
