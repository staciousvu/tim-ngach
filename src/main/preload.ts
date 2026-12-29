import { contextBridge, ipcRenderer } from 'electron'
contextBridge.exposeInMainWorld('api', {
  call: (name: string, ...args: unknown[]) => ipcRenderer.invoke('api', name, args),
  onChanged: (fn: (message: string | null) => void) => { ipcRenderer.on('changed', (_e, m) => fn(m)) },
})
