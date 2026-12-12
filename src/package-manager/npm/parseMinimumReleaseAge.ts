export const parseMinimumReleaseAge = (value: string): number => {
  const match = /^(\d+(?:\.\d+)?)([dhm])?$/.exec(value.trim())
  if (match === null) {
    return 0
  }
  const [, amount, unit] = match
  const days = Number(amount)
  switch (unit) {
    case 'm':
      return days / 1440
    case 'h':
      return days / 24
    default:
      return days
  }
}
