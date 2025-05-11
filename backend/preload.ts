/* eslint-disable @typescript-eslint/no-var-requires */
// Electron doesnt support ESM for renderer process. Alternatively, pass this file
// through a bundler but that feels like an overkill
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('BloopAPI', {
	getDefaultWatchedDir: () => ipcRenderer.invoke('get-default-watched-dir'),
	foo: 'bar',
	ping: () => ipcRenderer.invoke('sample:ping'),
	watchDirectory: (dirPath: string) => ipcRenderer.invoke('directory:watch', dirPath),
	onDirectoryUpdate: (callback: (data: { event: string; filePath: string }) => void) => {
		ipcRenderer.on('directory:update', (_event: unknown, data: { event: string; filePath: string }) => callback(data))
	},
	selectDirectory: () => ipcRenderer.invoke('dialog:selectDirectory'),
})
