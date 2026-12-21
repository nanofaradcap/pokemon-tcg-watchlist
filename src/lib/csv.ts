// Quotes alone do not keep spreadsheet applications from evaluating formulas.
// Prefix dangerous cells as text, including whitespace and full-width variants.
export function csvCell(value: unknown): string {
  const raw = String(value)
  const unsafe = /^[\t\r\n]|^\s*[=+@\-＝＋＠－]/u.test(raw)
  return '"' + (unsafe ? "'" : '') + raw.replace(/"/g, '""') + '"'
}
