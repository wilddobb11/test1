// Checks catalog integrity. Run: node tests/catalogo.test.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "products.js"), "utf8") + ";this.PRODUCTS=PRODUCTS;", ctx);
const P = ctx.PRODUCTS; let fails = 0;
const ok = (c, m) => { if (!c) { console.error("FAIL:", m); fails++; } };
ok(Object.isFrozen(P), "catalog is not frozen");
const ids = new Set(), names = new Set();
for (const p of P) {
  ok(Object.isFrozen(p), `${p.name} is not frozen`);
  ok(!ids.has(p.id), `duplicate id ${p.id}`); ids.add(p.id);
  ok(!names.has(p.name), `duplicate name ${p.name}`); names.add(p.name);
  ok(p.price === null || (Number.isInteger(p.price) && p.price > 0), `invalid price for ${p.name}`);
  ok(p.img.length > 0, `${p.name} has no photos`);
  for (const i of p.img) ok(fs.existsSync(path.join(root, "img", i + ".jpg")), `missing img/${i}.jpg`);
}
console.log(fails ? `${fails} failures` : `OK: ${P.length} products checked`);
process.exit(fails ? 1 : 0);
