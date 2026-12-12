// Oracle object rows use uppercase column names by default. Normalize them to
// predictable lower-case snake_case keys for the React API.
function normalizeRows(rows = []) {
  return rows.map((row) => Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key.toLowerCase(), value])
  ));
}
module.exports = { normalizeRows };
