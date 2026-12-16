import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('physicsArenaDesktop', {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  },
});
