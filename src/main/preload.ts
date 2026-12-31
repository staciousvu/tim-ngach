import { contextBridge, ipcRenderer } from 'electron'
contextBridge.exposeInMainWorld('api', {
  call: (name: string, ...args: unknown[]) => ipcRenderer.invoke('api', name, args),
  onGo: (fn: (page: string) => void) => { ipcRenderer.on('go', (_e, p) => fn(p)) },
  onLeavePlayer: (fn: () => void) => { ipcRenderer.removeAllListeners('leavePlayer'); ipcRenderer.on('leavePlayer', () => fn()) },
  onScript: (fn: (video: string, lines: unknown) => void) => { ipcRenderer.removeAllListeners('script'); ipcRenderer.on('script', (_e, v, l) => fn(v, l)) },
  onQueue: (fn: () => void) => { ipcRenderer.on('queue', () => fn()) },
  onUpdate: (fn: (status: unknown) => void) => { ipcRenderer.on('update', (_e, s) => fn(s)) },
  onChanged: (fn: (message: string | null) => void) => { ipcRenderer.on('changed', (_e, m) => fn(m)) },
})
