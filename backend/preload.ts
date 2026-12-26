/* eslint-disable @typescript-eslint/no-var-requires */
// Electron doesnt support ESM for renderer process. Alternatively, pass this file
// through a bundler but that feels like an overkill
const { contextBridge, ipcRenderer } = require('electron')

type FileChangesBatchPayload = {
	changes: Array<{ event: string; filePath: string }>
}

type DirectoryScanCompletePayload = {
	dirPath: string
}

contextBridge.exposeInMainWorld('BloopAPI', {
	// Basic functionality
	getDefaultWatchedDir: () => ipcRenderer.invoke('get-default-watched-dir'),
	ping: () => ipcRenderer.invoke('sample:ping'),
	selectDirectory: () => ipcRenderer.invoke('dialog:selectDirectory'),
	watchDirectory: (dirPath: string) =>
		ipcRenderer.invoke('directory:watch', dirPath),

	// File change event listeners (return unsubscribe callbacks to avoid leaks)
	onFileChangesBatch: (callback: (data: FileChangesBatchPayload) => void) => {
		const listener = (_event: unknown, data: FileChangesBatchPayload) => {
			callback(data)
		}
		ipcRenderer.on('file-changes-batch', listener)
		return () => {
			ipcRenderer.removeListener('file-changes-batch', listener)
		}
	},

	onDirectoryScanComplete: (
		callback: (data: DirectoryScanCompletePayload) => void
	) => {
		const listener = (_event: unknown, data: DirectoryScanCompletePayload) => {
			callback(data)
		}
		ipcRenderer.on('directory-scan-complete', listener)
		return () => {
			ipcRenderer.removeListener('directory-scan-complete', listener)
		}
	},

	// File operations for sync
	generateFileHash: (filePath: string) =>
		ipcRenderer.invoke('file:generateHash', filePath),
	getFileStats: (filePath: string) =>
		ipcRenderer.invoke('file:getStats', filePath),
	syncFile: (
		filePath: string,
		fileName: string,
		folderId: number,
		userId: number = 1
	) => ipcRenderer.invoke('file:sync', filePath, fileName, folderId, userId),
})
