// Replaces Next's built-in polyfill module (next/dist/build/polyfills/polyfill-module):
// Array.prototype.at/flat/flatMap, Object.fromEntries/hasOwn, String trimStart/trimEnd.
// Every browser Next 16 supports (Chrome/Edge/Firefox 111+, Safari 16.4+) has these built in,
// so shipping them only costs download and parse time (flagged by Lighthouse as legacy JavaScript).
export {}
