# Seguridad de Wild Inscription

## Qué protege el sitio
- **Catálogo inmutable:** `products.js` congela los productos (`Object.freeze`). El carrito guarda solo `id → cantidad`; el total se recalcula siempre desde el catálogo, nunca desde lo que muestre la pantalla.
- **Validación de entradas:** nombre (solo letras), correo (formato estricto, sin saltos de línea ni puntos dobles) o teléfono (7–15 dígitos), límites de longitud y cantidad máxima por producto (50).
- **Anti-XSS:** todo el contenido se inserta con `textContent`, sin `innerHTML`.
- **CSP:** solo se ejecutan scripts y estilos del propio sitio; no hay conexiones externas ni formularios que envíen datos a terceros.
- **Anti-spam:** campo trampa (honeypot) y espera de 30 s entre pedidos.
- **Enlaces externos:** `noopener noreferrer`; sin cabecera Referer.

## Límite importante
Es un sitio estático: el navegador del cliente puede modificarse desde sus herramientas de desarrollador. Por eso **el precio mostrado es referencial y debe confirmarse antes de producir o cobrar**. Verificar los precios del lado del servidor exigiría un backend (por ejemplo, una función serverless con su propio catálogo).

## Protección del repositorio (se configura en GitHub)
1. Activar autenticación en dos pasos en la cuenta.
2. Settings → Branches → regla para `main`: exigir pull request, bloquear force-push y borrado.
3. Settings → Code security: activar alertas de secretos y Dependabot.
4. No guardar claves ni tokens en el repositorio (es público).

## Pruebas
`node tests/catalogo.test.js` verifica que el catálogo esté congelado, sin duplicados, con precios enteros y con todas sus fotos.
