/**
 * Capitalize only the first letter of a string.
 *
 * @param {string} str - The input string to capitalize.
 * @returns {string} - The capitalized string.
 *
 * @example
 * capitalizeFirst("wine"); // "Wine"
 * capitalizeFirst("WINE"); // "Wine"
 */
export function capitalizeFirst(str: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

/**
 * Capitalize the first letter of every word in a string.
 *
 * @param {string} str - The input string to capitalize.
 * @returns {string} - The string with each word capitalized.
 *
 * @example
 * capitalizeWords("red wine"); // "Red Wine"
 * capitalizeWords("sparkling WATER"); // "Sparkling Water"
 */
export function capitalizeWords(str: string): string {
  if (!str) return "";
  return str
    .split(" ")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}


export function formatNaira(amount: number) {
  return amount.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}