/**
 * Builds the title and commit message for a named group of dependencies.
 * @param groupName - The group name from the matching rule.
 * @returns The update message on a single line.
 */
export const renderGroupUpdateMessage = (groupName: string): string =>
  `chore(deps): update ${groupName.trim().replaceAll(/\s+/g, ' ')}`
