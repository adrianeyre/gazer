/** Splits a row of CelesTrak's CSV at its commas, except inside double quotes, which are removed. */
export function splitCsvRow(row: string): string[] {
  if (!row.includes('"')) return row.split(',')
  return row
    .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
    .map((value) => value.replace(/^"(.*)"$/, '$1').replaceAll('""', '"'))
}
