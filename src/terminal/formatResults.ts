import type { OutdatedPackageResult } from '../core/OutdatedPackageResult.js'

/**
 * Formats one row per package in processing order, including members of grouped updates.
 * @param results - The individual package outcomes.
 * @returns A plain-text table and package counts by status.
 */
export const formatResults = (results: readonly OutdatedPackageResult[]): string => {
  const headers = ['Package', 'Current', 'Target', 'Status'] as const
  const counts = { created: 0, skipped: 0, failed: 0 }
  const rows = results.map(({ outdatedPackage, status }) => {
    const { name, currentVersion, newVersion } = outdatedPackage
    counts[status]++
    return { Package: name, Current: currentVersion.version, Target: newVersion.version, Status: status }
  })

  const columns = headers.map(header => {
    let width = header.length
    for (const row of rows) {
      width = Math.max(width, row[header].length)
    }
    return { header, width }
  })

  return [
    `Processed ${results.length} ${results.length === 1 ? 'package' : 'packages'}:`,
    '',
    columns.map(({ header, width }) => header.padEnd(width)).join('  ').trimEnd(),
    columns.map(({ width }) => '-'.repeat(width)).join('  '),
    ...rows.map(row => columns.map(({ header, width }) => row[header].padEnd(width)).join('  ').trimEnd()),
    '',
    `Created: ${counts.created}, Skipped: ${counts.skipped}, Failed: ${counts.failed}`
  ].join('\n')
}
