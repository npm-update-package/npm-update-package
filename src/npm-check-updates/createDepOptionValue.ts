import type { DependencyType } from '../package-json/DependencyType.js'
import { getSelectedDependencyTypes } from './getSelectedDependencyTypes.js'
import { toDependency } from './toDependency.js'

export const createDepOptionValue = (dependencyTypes: DependencyType[]): string => {
  return getSelectedDependencyTypes(dependencyTypes)
    .map((dependencyType) => toDependency(dependencyType))
    .join(',')
}
