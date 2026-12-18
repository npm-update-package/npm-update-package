import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'

/**
 * Formats one row per package in processing order, including members of grouped updates.
 * @param results - The individual package outcomes.
 * @returns A plain-text table and package counts by status.
 */
export const formatResults = (results: readonly OutdatedPackageResult[]): string => {
  const headers = ['Package', 'Current', 'Target', 'Status']
  const widths = headers.map(header => header.length)
  const counts = { created: 0, skipped: 0, failed: 0 }
  const rows = results.map(({ outdatedPackage, status }) => {
    const { name, currentVersion, newVersion } = outdatedPackage
    counts[status]++
    const row = [name, currentVersion.version, newVersion.version, status]
    for (const [index, cell] of row.entries()) {
      widths[index] = Math.max(widths[index] ?? 0, cell.length)
    }
    return row
  })

  const formatRow = (row: string[]): string =>
    row.map((cell, index) => cell.padEnd(widths[index] ?? 0)).join('  ').trimEnd()

  return [
    `Processed ${results.length} ${results.length === 1 ? 'package' : 'packages'}:`,
    '',
    formatRow(headers),
    widths.map(width => '-'.repeat(width)).join('  '),
    ...rows.map(row => formatRow(row)),
    '',
    `Created: ${counts.created}, Skipped: ${counts.skipped}, Failed: ${counts.failed}`
  ].join('\n')
}
