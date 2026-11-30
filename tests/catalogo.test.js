// Verifica la integridad del catálogo. Ejecutar: node tests/catalogo.test.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "products.js"), "utf8") + ";this.PRODUCTS=PRODUCTS;", ctx);
const P = ctx.PRODUCTS; let fails = 0;
const ok = (c, m) => { if (!c) { console.error("FALLA:", m); fails++; } };
ok(Object.isFrozen(P), "catálogo no congelado");
const ids = new Set(), names = new Set();
for (const p of P) {
  ok(Object.isFrozen(p), `${p.name} no congelado`);
  ok(!ids.has(p.id), `id duplicado ${p.id}`); ids.add(p.id);
  ok(!names.has(p.name), `nombre duplicado ${p.name}`); names.add(p.name);
  ok(p.price === null || (Number.isInteger(p.price) && p.price > 0), `precio inválido en ${p.name}`);
  ok(p.img.length > 0, `${p.name} sin fotos`);
  for (const i of p.img) ok(fs.existsSync(path.join(root, "img", i + ".jpg")), `falta img/${i}.jpg`);
}
console.log(fails ? `${fails} fallas` : `OK: ${P.length} productos verificados`);
process.exit(fails ? 1 : 0);
