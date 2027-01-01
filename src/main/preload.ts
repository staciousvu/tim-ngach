import { contextBridge, ipcRenderer } from 'electron'
contextBridge.exposeInMainWorld('api', {
  call: (name: string, ...args: unknown[]) => ipcRenderer.invoke('api', name, args),
  onGo: (fn: (page: string) => void) => { ipcRenderer.on('go', (_e, p) => fn(p)) },
  onLeavePlayer: (fn: () => void) => { ipcRenderer.removeAllListeners('leavePlayer'); ipcRenderer.on('leavePlayer', () => fn()) },
  onScript: (fn: (video: string, lines: unknown) => void) => { ipcRenderer.removeAllListeners('script'); ipcRenderer.on('script', (_e, v, l) => fn(v, l)) },
  /** Phần AI đã viết trong lúc chờ. Trả về hàm để thôi nghe. */
  onAi: (fn: (id: string, part: unknown) => void) => { const hear = (_e: unknown, id: string, part: unknown) => fn(id, part); ipcRenderer.on('ai', hear); return () => { ipcRenderer.removeListener('ai', hear) } },
  onQueue: (fn: () => void) => { ipcRenderer.on('queue', () => fn()) },
  /** App vừa đổi sang key dự phòng, hoặc tình trạng của key vừa thay đổi. */
  onKey: (fn: (moved: unknown) => void) => { ipcRenderer.on('key', (_e, m) => fn(m)) },
  onUpdate: (fn: (status: unknown) => void) => { ipcRenderer.on('update', (_e, s) => fn(s)) },
  onChanged: (fn: (message: string | null) => void) => { ipcRenderer.on('changed', (_e, m) => fn(m)) },
})
