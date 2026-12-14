import { execa } from 'execa'

/**
 * Runs an executable in the current working directory and returns its standard output.
 * @param command - The executable to run.
 * @param args - The arguments to pass directly to the executable.
 * @returns The command's standard output.
 * @throws If the command fails to start or exits unsuccessfully.
 */
export const runCommand = async (command: string, ...args: string[]): Promise<string> => {
  const { stdout } = await execa(command, args)
  return stdout
}
