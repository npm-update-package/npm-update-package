/**
 * Checks whether a compiler accepts its input without throwing.
 * @param compile - The compilation operation to try.
 * @returns Whether compilation succeeded.
 */
export const canCompile = (compile: () => unknown): boolean => {
  try {
    compile()
    return true
  } catch {
    return false
  }
}
