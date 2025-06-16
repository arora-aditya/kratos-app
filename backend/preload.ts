/* eslint-disable @typescript-eslint/no-var-requires */
// Electron doesnt support ESM for renderer process. Alternatively, pass this file
// through a bundler but that feels like an overkill
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('BloopAPI', {
	// Basic functionality
	getDefaultWatchedDir: () => ipcRenderer.invoke('get-default-watched-dir'),
	ping: () => ipcRenderer.invoke('sample:ping'),
	selectDirectory: () => ipcRenderer.invoke('dialog:selectDirectory'),
	watchDirectory: (dirPath: string) =>
		ipcRenderer.invoke('directory:watch', dirPath),

	// File change event listeners
	onFileChangesBatch: (
		callback: (data: {
			changes: Array<{ event: string; filePath: string }>
		}) => void
	) => {
		ipcRenderer.on(
			'file-changes-batch',
			(
				_event: unknown,
				data: { changes: Array<{ event: string; filePath: string }> }
			) => callback(data)
		)
	},

	onDirectoryScanComplete: (callback: (data: { dirPath: string }) => void) => {
		ipcRenderer.on(
			'directory-scan-complete',
			(_event: unknown, data: { dirPath: string }) => callback(data)
		)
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

	// File move operations
	moveFile: (
		sourceFilePath: string,
		destinationFolderPath: string,
		fileName: string
	) =>
		ipcRenderer.invoke(
			'file:move',
			sourceFilePath,
			destinationFolderPath,
			fileName
		),
	moveFiles: (
		operations: Array<{
			sourceFilePath: string
			destinationFolderPath: string
			fileName: string
		}>
	) => ipcRenderer.invoke('file:moveMultiple', operations),
	createDirectory: (dirPath: string) =>
		ipcRenderer.invoke('directory:create', dirPath),

	// Generic event handling
	removeListener: (channel: string, callback: (data: unknown) => void) => {
		ipcRenderer.removeListener(channel, callback)
	},
})
