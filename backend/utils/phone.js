// Phone numbers as guests type them, tidied for storing and for tel: and
// wa.me links: one leading "+" at most (guests sometimes type "++49…").
const cleanPhone = (value) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:\+\s*){2,}/, "+");

module.exports = { cleanPhone };
