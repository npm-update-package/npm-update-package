export const canCompile = (compile: () => unknown): boolean => {
  try {
    compile()
    return true
  } catch {
    return false
  }
}
