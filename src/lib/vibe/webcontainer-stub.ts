/**
 * WebContainer API Stub
 *
 * This stub provides a fallback when @webcontainer/api is not installed.
 * The actual package is optional and requires special server configuration.
 */

export const WebContainer = {
  boot: async () => {
    throw new Error(
      'WebContainer API not available. Install @webcontainer/api package to use this feature.'
    );
  },
};

export default { WebContainer };
