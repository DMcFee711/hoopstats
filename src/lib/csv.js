/**
 * Quote a value for CSV export. Embedded double quotes are doubled, which the
 * existing importer already understands (it unescapes "" back to ").
 */
export function toCsvField(value) {
  const str = value === undefined || value === null ? '' : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}
