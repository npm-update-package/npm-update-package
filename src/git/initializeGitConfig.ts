import type { Options } from '../options/Options.js'
import type { Git } from './Git.js'

/**
 * Sets the Git identity for update commits using the configured name and email.
 * @param git - The operation used to write repository Git settings.
 * @param options - The optional Git user name and email.
 */
export const initializeGitConfig = async (
  git: Pick<Git, 'setConfig'>,
  options: Pick<Options, 'gitUserName' | 'gitUserEmail'>
): Promise<void> => {
  if (options.gitUserName !== undefined) {
    await git.setConfig('user.name', options.gitUserName)
  }

  if (options.gitUserEmail !== undefined) {
    await git.setConfig('user.email', options.gitUserEmail)
  }
}
