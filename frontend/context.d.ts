/* ********************************************************************
 *   Declaration file for the API exposed over the context bridge
 *********************************************************************/

export interface IBloopAPI {
	// Basic functionality
	ping: () => Promise<string>
	getDefaultWatchedDir: () => Promise<string | null>
	selectDirectory: () => Promise<string | null>
	watchDirectory: (dirPath: string) => Promise<string>

	// File change event listeners
	onFileChangesBatch: (
		callback: (data: {
			changes: Array<{ event: string; filePath: string }>
		}) => void
	) => void
	onDirectoryScanComplete: (
		callback: (data: { dirPath: string }) => void
	) => void

	// File operations for sync
	generateFileHash: (filePath: string) => Promise<string>
	getFileStats: (
		filePath: string
	) => Promise<{ size: number; lastModified: string }>
	syncFile: (
		filePath: string,
		fileName: string,
		folderId: number,
		userId?: number
	) => Promise<{
		file_path: string
		file_name: string
		file_hash: string
		folder_id: number
		user_id: number
		file_size: number
		last_modified: string
	}>

	// Generic event handling
	removeListener: (channel: string, callback: (data: unknown) => void) => void
}

declare global {
	interface Window {
		BloopAPI: IBloopAPI
	}
}
