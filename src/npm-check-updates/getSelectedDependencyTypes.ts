import { DependencyType } from '../package-json/DependencyType.js'

const defaultLookupTypes = [
  DependencyType.Dependencies,
  DependencyType.DevDependencies,
  DependencyType.OptionalDependencies
]

/**
 * Uses the default lookup sections when the caller supplies an empty selection.
 * @param dependencyTypes - The configured dependency sections.
 * @returns The dependency sections in lookup order.
 */
export const getSelectedDependencyTypes = (dependencyTypes: readonly DependencyType[]): readonly DependencyType[] => {
  return dependencyTypes.length === 0 ? defaultLookupTypes : dependencyTypes
}
