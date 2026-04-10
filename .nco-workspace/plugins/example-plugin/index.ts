/**
 * Example Plugin
 *
 * This is a demonstration plugin showing how to create NCO Dashboard plugins.
 *
 * @module plugins/example-plugin
 * @version 1.0.0
 */

export interface ExamplePluginConfig {
  enabled: boolean;
  message?: string;
}

export default {
  name: 'example-plugin',
  version: '1.0.0',

  /**
   * Plugin initialization function
   * Called when plugin is loaded
   */
  init: async (config?: ExamplePluginConfig) => {
    console.log('[ExamplePlugin] Initializing...');

    const message = config?.message || 'Hello from Example Plugin!';
    console.log(`[ExamplePlugin] ${message}`);

    // Example: Add custom functionality
    // window.examplePlugin = { ... };

    console.log('[ExamplePlugin] Initialized successfully');
  },

  /**
   * Custom components provided by this plugin
   */
  components: {
    // Example component (would be implemented separately)
    // ExampleWidget: () => <div>Example Widget</div>
  },

  /**
   * Custom hooks provided by this plugin
   */
  hooks: {
    // Example hook
    useExampleData: () => {
      return { data: 'Example data from plugin hook' };
    },
  },

  /**
   * Utility functions provided by this plugin
   */
  utils: {
    // Example utility
    formatExampleData: (input: string) => {
      return `[Example] ${input}`;
    },
  },
};
