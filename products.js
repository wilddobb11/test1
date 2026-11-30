// Wild Inscription catalog. Edit this file to add or change products.
// price: amount in Colombian pesos (COP), or null => "Consultar precio"
// img: list of photos in /img (the first one is the cover)
// ids come from array position: add new products at the end.
const RAW_PRODUCTS = [
  { name: "Pistola para cosplay", cat: "Cosplay", price: 68000, weight: "216.01 g", time: "9:30", img: ["01"] },
  { name: "Pistola Desert Eagle", cat: "Cosplay", price: 68000, weight: "216.01 g", time: "9:30", img: ["22", "23"] },
  { name: "Pistola Resident Evil Requiem", cat: "Cosplay", price: 140000, weight: "372.55 g", time: "19:24", img: ["44"] },
  { name: "Rifle Helldivers 2", cat: "Cosplay", price: 340000, weight: "1191.47 g", time: "47:27", img: ["28"] },
  { name: "Pistola de dardos (prototipo)", cat: "Cosplay", price: null, img: ["04"] },
  { name: "Sable de luz Obi-Wan", cat: "Cosplay", price: 48000, weight: "131.33 g", time: "8:00", img: ["24"] },
  { name: "Katana negra", cat: "Katanas y espadas", price: 33000, weight: "112.47 g", time: "5:00", img: ["09"] },
  { name: "Katana morada", cat: "Katanas y espadas", price: 42000, weight: "134.02 g", time: "6:06", img: ["09"] },
  { name: "Katana bicolor escalada", cat: "Katanas y espadas", price: 67000, weight: "298.91 g", time: "7:53", img: ["12"] },
  { name: "Katana Kimetsu no Yaiba", cat: "Katanas y espadas", price: 120000, weight: "283.83 g", time: "18:39", img: ["27"] },
  { name: "Espada WoW", cat: "Katanas y espadas", price: null, img: ["33"] },
  { name: "Espadas Genshin Impact (Skirk)", cat: "Katanas y espadas", price: null, img: ["34", "35"] },
  { name: "Fursuit head base", cat: "Fursuit", price: 200000, weight: "330.67 g", time: "30:12", img: ["39"] },
  { name: "Orejas fursuit head", cat: "Fursuit", price: 80000, weight: "145.93 g", time: "12:39", img: ["40"] },
  { name: "Ojos fursuit", cat: "Fursuit", price: 8000, weight: "23.14 g", time: "1:10", img: ["37"] },
  { name: "Malla para los ojos de fursuit", cat: "Fursuit", price: 4000, weight: "5.10 g", time: "0:40", img: ["05"] },
  { name: "Dientes fursuit head", cat: "Fursuit", price: 8000, weight: "14.75 g", time: "1:11", img: ["19"] },
  { name: "Fursuit strap", cat: "Fursuit", price: 13000, weight: "25.07 g", time: "1:57", img: ["16"] },
  { name: "Fursuit hinge V", cat: "Fursuit", price: 14000, weight: "31.86 g", time: "1:50", img: ["38"] },
  { name: "Feet paw con garras extraíbles", cat: "Fursuit", price: 260000, weight: "897.64 g", time: "25:48", img: ["25"] },
  { name: "Aretes para fursuit head", cat: "Accesorios", price: null, img: ["31", "32"] },
  { name: "Llaveros (espirales)", cat: "Llaveros", price: 6000, img: ["13"] },
  { name: "Llaveros (gatitos)", cat: "Llaveros", price: 6000, img: ["14"] },
  { name: "Llaveros (patitas)", cat: "Llaveros", price: 6000, img: ["15"] },
  { name: "Llavero entrelazado", cat: "Llaveros", price: 15000, weight: "32.55 g", time: "2:28", img: ["17"] },
  { name: "Llavero antiestrés", cat: "Llaveros", price: 13000, weight: "24.39 g", time: "1:56", img: ["18"] },
  { name: "Pruebas de llaveros", cat: "Llaveros", price: 6000, img: ["07"] },
  { name: "Dragón articulado", cat: "Figuras", price: 30000, weight: "57.98 g", time: "5:06", img: ["02"] },
  { name: "Dinosaurio esqueleto", cat: "Figuras", price: 20000, weight: "39.86 g", time: "2:52", img: ["41"] },
  { name: "Guardián articulado (prueba)", cat: "Figuras", price: null, img: ["08"] },
  { name: "Robot promocional impresora A1", cat: "Figuras", price: null, img: ["06"] },
  { name: "Mecha", cat: "Figuras", price: 55000, weight: "124.30 g", time: "8:33", img: ["42"] },
  { name: "Casco Rey Exánime", cat: "Cosplay", price: 300000, weight: "725.16 g", time: "46:47", img: ["20"] },
  { name: "Anillo Noctis", cat: "Accesorios", price: 7000, weight: "4.20 g", time: "1:23", img: ["21"] },
  { name: "Collar de puntas", cat: "Accesorios", price: 64000, weight: "221.91 g", time: "9:03", img: ["36"] },
  { name: "Aretes", cat: "Accesorios", price: null, img: ["29", "30"] },
  { name: "Soporte para diadema", cat: "Hogar y escritorio", price: 26000, weight: "99.00 g", time: "3:42", img: ["03"] },
  { name: "Torre de dados Smash", cat: "Hogar y escritorio", price: 74000, weight: "278.23 g", time: "10:41", img: ["10", "11"] },
  { name: "Caja de cartas movible", cat: "Hogar y escritorio", price: 110000, weight: "398.15 g", time: "13:17", img: ["43"] },
  { name: "Posavasos", cat: "Hogar y escritorio", price: 10000, weight: "23.04 g", time: "1:18", img: ["45"] },
  { name: "Arte personalizado", cat: "Hogar y escritorio", price: null, img: ["26"] },
];

// Immutable catalog: each product gets an id and is frozen so that
// no script can change prices at runtime.
const PRODUCTS = Object.freeze(
  RAW_PRODUCTS.map((p, i) =>
    Object.freeze({ ...p, id: "p" + String(i + 1).padStart(2, "0"), img: Object.freeze([...p.img]) })
  )
);
