import type { DependencyType } from '../package-json/DependencyType.js'
import { toDependency } from './toDependency.js'

export const createDepOptionValue = (dependencyTypes: DependencyType[]): string => {
  return dependencyTypes
    .map((dependencyType) => toDependency(dependencyType))
    .join(',')
}
