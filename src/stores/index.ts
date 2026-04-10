/**
import { Index, Store } from 'lucide-react';

 * Centralized Stores Index
 *
 * All global state stores are exported from here.
 */

export { daemonStore, getDaemonStore } from './daemon-store';
export type { DaemonInfo, WorkspaceWithDaemons, DaemonStoreState } from './daemon-store';

// Web Downloader Store
export {
  WebDownloaderProvider,
  useWebDownloader,
  useSelectedTask,
  useSelectedProject,
  useRunningTasks,
} from './web-downloader-store';
export type {
  DownloadTask,
  NextJsProject,
  WebDownloaderState,
  WebDownloaderActions,
  WebDownloaderContextType,
} from './web-downloader-store';
