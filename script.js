// ====== CONFIGURACIÓN: cambia estos datos por los tuyos ======
const CONFIG = {
  whatsapp: "573000000000",          // número con código de país, sin + ni espacios
  email: "contacto@wildinscription.com",
  instagram: "wildinscription",      // usuario sin @
  ciudad: "Tu ciudad, País",
};
// =============================================================

const $ = (s) => document.querySelector(s);
const fmt = (n) => "$" + n.toLocaleString("es-CO");
const cart = new Map(); // nombre -> cantidad

// ---------- Galería ----------
const cats = ["Todos", ...new Set(PRODUCTS.map((p) => p.cat))];
let activeCat = "Todos";

function renderFilters() {
  $("#filters").innerHTML = "";
  cats.forEach((c) => {
    const b = document.createElement("button");
    b.className = "chip";
    b.textContent = c;
    b.setAttribute("aria-pressed", c === activeCat);
    b.onclick = () => { activeCat = c; renderFilters(); renderGrid(); };
    $("#filters").append(b);
  });
}

function renderGrid() {
  const grid = $("#grid");
  grid.innerHTML = "";
  PRODUCTS.forEach((p, i) => {
    if (activeCat !== "Todos" && p.cat !== activeCat) return;
    const card = document.createElement("article");
    card.className = "card";
    const meta = [p.weight, p.time && p.time + " h"].filter(Boolean).join(" · ");
    card.innerHTML = `
      <button class="thumb" aria-label="Ver fotos de ${p.name}">
        <img src="img/${p.img[0]}.jpg" alt="${p.name}" loading="lazy">
        ${p.img.length > 1 ? `<span class="badge">${p.img.length} fotos</span>` : ""}
      </button>
      <div class="info">
        <h3>${p.name}</h3>
        ${meta ? `<span class="meta">${meta}</span>` : ""}
        <span class="price">${p.price ? fmt(p.price) : "Consultar precio"}</span>
        <button class="btn small">Agregar al pedido</button>
      </div>`;
    card.querySelector(".thumb").onclick = () => openLightbox(i);
    card.querySelector(".btn").onclick = () => addToCart(p.name);
    grid.append(card);
  });
}

// ---------- Lightbox ----------
let lbProduct = 0, lbIndex = 0;
const lb = $("#lightbox");
function showLb() {
  const p = PRODUCTS[lbProduct];
  lb.querySelector("img").src = `img/${p.img[lbIndex]}.jpg`;
  lb.querySelector("img").alt = p.name;
  lb.querySelector(".lb-cap").textContent = p.img.length > 1 ? `${p.name} (${lbIndex + 1}/${p.img.length})` : p.name;
  lb.querySelectorAll(".lb-nav").forEach((b) => (b.hidden = p.img.length < 2));
}
function openLightbox(i) { lbProduct = i; lbIndex = 0; showLb(); lb.hidden = false; }
function step(d) { const n = PRODUCTS[lbProduct].img.length; lbIndex = (lbIndex + d + n) % n; showLb(); }
lb.querySelector(".lb-close").onclick = () => (lb.hidden = true);
lb.querySelector(".prev").onclick = () => step(-1);
lb.querySelector(".next").onclick = () => step(1);
lb.onclick = (e) => { if (e.target === lb) lb.hidden = true; };
document.addEventListener("keydown", (e) => {
  if (lb.hidden) return;
  if (e.key === "Escape") lb.hidden = true;
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "ArrowRight") step(1);
});

// ---------- Pedido ----------
function addToCart(name) { cart.set(name, (cart.get(name) || 0) + 1); renderCart(); }
function changeQty(name, d) {
  const q = (cart.get(name) || 0) + d;
  q > 0 ? cart.set(name, q) : cart.delete(name);
  renderCart();
}
function renderCart() {
  const list = $("#cartList");
  list.innerHTML = "";
  let total = 0, count = 0;
  cart.forEach((q, name) => {
    const p = PRODUCTS.find((x) => x.name === name);
    count += q;
    if (p.price) total += p.price * q;
    const li = document.createElement("li");
    li.innerHTML = `<span class="nm">${name}${p.price ? "" : " <small class='muted'>(consultar)</small>"}</span>
      <button aria-label="Quitar uno">−</button><span>${q}</span><button aria-label="Agregar uno">+</button>`;
    const [minus, plus] = li.querySelectorAll("button");
    minus.onclick = () => changeQty(name, -1);
    plus.onclick = () => changeQty(name, 1);
    list.append(li);
  });
  $("#cartEmpty").hidden = cart.size > 0;
  $("#cartTotal").textContent = fmt(total);
  $("#cartCount").hidden = count === 0;
  $("#cartCount").textContent = count;
}

function buildMessage(f) {
  const lines = [`Hola, quiero hacer un pedido en Wild Inscription.`, ``, `Nombre: ${f.nombre.value.trim()}`, `Contacto: ${f.contacto.value.trim()}`];
  if (cart.size) {
    lines.push("", "Productos:");
    cart.forEach((q, name) => lines.push(`- ${q} x ${name}`));
    lines.push(`Total estimado: ${$("#cartTotal").textContent}`);
  }
  if (f.detalles.value.trim()) lines.push("", "Detalles:", f.detalles.value.trim());
  return lines.join("\n");
}

let via = "whatsapp";
document.querySelectorAll("#orderForm button[type=submit]").forEach((b) => (b.onclick = () => (via = b.dataset.via)));
$("#orderForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target, msg = $("#formMsg");
  if (!f.nombre.value.trim() || !f.contacto.value.trim()) { msg.textContent = "Escribe tu nombre y un medio de contacto."; return; }
  if (!cart.size && !f.detalles.value.trim()) { msg.textContent = "Agrega productos o describe tu pedido."; return; }
  msg.textContent = "";
  const text = encodeURIComponent(buildMessage(f));
  window.open(
    via === "whatsapp"
      ? `https://wa.me/${CONFIG.whatsapp}?text=${text}`
      : `mailto:${CONFIG.email}?subject=${encodeURIComponent("Pedido Wild Inscription")}&body=${text}`,
    "_blank"
  );
});

// ---------- Contacto ----------
$("#contactBox").innerHTML = `
  <a href="https://wa.me/${CONFIG.whatsapp}" target="_blank" rel="noopener"><small>WhatsApp</small><span>+${CONFIG.whatsapp}</span></a>
  <a href="mailto:${CONFIG.email}"><small>Correo</small><span>${CONFIG.email}</span></a>
  <a href="https://instagram.com/${CONFIG.instagram}" target="_blank" rel="noopener"><small>Instagram</small><span>@${CONFIG.instagram}</span></a>
  <a href="#contacto"><small>Ubicación</small><span>${CONFIG.ciudad}</span></a>`;

$("#year").textContent = new Date().getFullYear();
renderFilters();
renderGrid();
renderCart();
