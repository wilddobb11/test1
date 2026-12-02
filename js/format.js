/**
 * Formats an integer amount of Colombian pesos, for example "$42.000".
 * @param {number} amount
 * @returns {string}
 */
export function formatCOP(amount) {
  return "$" + amount.toLocaleString("es-CO");
}
