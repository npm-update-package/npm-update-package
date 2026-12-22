import { StatusCodes } from 'http-status-codes'

/**
 * Checks the HTTP status even when Octokit uses a separate copy of its error class.
 * @param value - The error caught during a GitHub request.
 * @returns Whether the request returned HTTP 404.
 */
export const isNotFoundError = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  'status' in value &&
  value.status === StatusCodes.NOT_FOUND
