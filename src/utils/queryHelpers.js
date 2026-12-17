// Query-string helpers. Express gives an array when a parameter is repeated (?search=a&search=b),
// so every string we read from the query goes through getString first.
const getString = (value) => (typeof value === "string" ? value : "");

// Escapes regex characters so user text is matched literally ("." means a dot, not any character)
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = { getString, escapeRegex };
