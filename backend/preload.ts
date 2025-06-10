/* eslint-disable @typescript-eslint/no-var-requires */
// Electron doesnt support ESM for renderer process. Alternatively, pass this file
// through a bundler but that feels like an overkill
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('BloopAPI', {
	getDefaultWatchedDir: () => ipcRenderer.invoke('get-default-watched-dir'),
	foo: 'bar',
	ping: () => ipcRenderer.invoke('sample:ping'),
	watchDirectory: (dirPath: string) =>
		ipcRenderer.invoke('directory:watch', dirPath),
	onDirectoryUpdate: (
		callback: (data: { event: string; filePath: string }) => void
	) => {
		ipcRenderer.on(
			'directory:update',
			(_event: unknown, data: { event: string; filePath: string }) =>
				callback(data)
		)
	},
	selectDirectory: () => ipcRenderer.invoke('dialog:selectDirectory'),
	
	// File sync methods
	generateFileHash: (filePath: string) => 
		ipcRenderer.invoke('file:generateHash', filePath),
	getFileStats: (filePath: string) => 
		ipcRenderer.invoke('file:getStats', filePath),
	syncFile: (filePath: string, fileName: string, folderId: number, userId: number = 1) => 
		ipcRenderer.invoke('file:sync', filePath, fileName, folderId, userId),
	getDirectoryFiles: (directoryPath: string) => 
		ipcRenderer.invoke('directory:getFiles', directoryPath),
	bulkSyncFiles: (files: Array<{ filePath: string; fileName: string; folderId: number }>, userId: number = 1) => 
		ipcRenderer.invoke('file:bulkSync', files, userId),
	syncDirectoryFiles: (directoryPath: string, folderId: number, userId: number = 1) => 
		ipcRenderer.invoke('directory:syncFiles', directoryPath, folderId, userId),
	
	// Generic sync-related functions
	on: (channel: string, callback: (data: unknown) => void) => {
		ipcRenderer.on(channel, (_event: unknown, data: unknown) => callback(data))
	},
	removeListener: (channel: string, callback: (data: unknown) => void) => {
		ipcRenderer.removeListener(channel, callback)
	},
	invoke: (channel: string, data: unknown) => ipcRenderer.invoke(channel, data),
})
