import { DependencyType } from '../package-json/DependencyType.js'

const defaultLookupTypes = [
  DependencyType.Dependencies,
  DependencyType.DevDependencies,
  DependencyType.OptionalDependencies
]

export const getSelectedDependencyTypes = (dependencyTypes: readonly DependencyType[]): readonly DependencyType[] => {
  return dependencyTypes.length === 0 ? defaultLookupTypes : dependencyTypes
}
