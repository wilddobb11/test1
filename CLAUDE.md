# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Página web de **Wild Inscription**, tienda de impresiones 3D: galería/catálogo, pedidos, cotización de precios y contacto. Todo el contenido es en español y los precios en pesos colombianos (COP, enteros). El catálogo se actualiza con frecuencia. Hoy se publica en GitHub Pages (`https://wilddobb11.github.io/test1/`) y está previsto migrarla a un dominio propio.

Sitio estático sin dependencias ni paso de build (HTML, CSS y JS planos, sin `package.json`).

## Comandos

- Ver el sitio: abrir `index.html` en el navegador (no requiere servidor).
- Prueba: `node tests/catalogo.test.js` (la única). Verifica que el catálogo esté congelado, sin ids ni nombres duplicados, con precios enteros positivos o `null`, y que exista cada `img/NN.jpg` referenciada. Sale con código 1 si falla. Ejecutarla tras cualquier cambio en `products.js` o `img/`.

## Arquitectura

- `index.html` carga `products.js` y luego `script.js` como scripts clásicos que comparten globales (`PRODUCTS`, `CONFIG`); no hay módulos.
- `products.js`: el catálogo editable (`RAW_PRODUCTS`) se transforma en `PRODUCTS` congelado, asignando ids `p01`, `p02`… **según la posición en el arreglo**; agregar productos al final evita cambiar ids. `price: null` se muestra como "Consultar precio" y no suma al total. `img` lista nombres base de `img/` (el primero es la portada); `weight` y `time` son opcionales.
- La prueba carga `products.js` en un contexto `vm` de Node y lee la constante global `PRODUCTS`, así que ese archivo no debe usar el DOM ni renombrarla.
- `script.js`: bloque `CONFIG` editable al inicio (WhatsApp, correo, Instagram, ciudad; hoy con valores de ejemplo) y un IIFE que renderiza filtros por categoría, grilla, lightbox, carrito y contacto. No hay backend: el formulario arma el mensaje del pedido y abre `wa.me` o `mailto:`.

## Invariantes de seguridad (ver SECURITY.md)

- Construir el DOM solo con el helper `el()` / `textContent`; nunca `innerHTML`.
- El carrito guarda solo `id → cantidad`; el total se recalcula siempre desde `PRODUCTS`, nunca desde el DOM. El precio mostrado es referencial (el cliente puede alterarlo) y se confirma antes de producir.
- La CSP en el `<meta>` de `index.html` es `default-src 'none'` con scripts/estilos/imágenes solo de `'self'` y sin `connect-src` ni `form-action`: se bloquean `<script>`/`<style>` en línea, atributos `style="..."`, CDNs o fuentes externas y `fetch`. Si una función nueva lo necesita, la CSP debe ajustarse a propósito.
- Validación de nombre/correo/teléfono, limpieza de caracteres de control, honeypot `website`, espera de 30 s entre pedidos, `MAX_QTY = 50` y `noopener noreferrer` en enlaces externos son deliberados.

## Dominio

La URL `https://wilddobb11.github.io/test1/` está fija en `index.html` (canonical, Open Graph, Twitter), `sitemap.xml` y `robots.txt`. Al pasar al dominio propio hay que cambiarla en todos ellos (y agregar `CNAME` para GitHub Pages).
