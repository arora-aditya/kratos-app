/* ********************************************************************
 *   Declaration file for the API exposed over the context bridge
 *********************************************************************/

export interface IBloopAPI {
	foo: string
	ping: () => Promise<string>
	watchDirectory: (dirPath: string) => Promise<string>
	onDirectoryUpdate: (
		callback: (data: { event: string; filePath: string }) => void
	) => void
	selectDirectory: () => Promise<string | null>
	getDefaultWatchedDir: () => Promise<string | null>
	
	// File sync methods
	generateFileHash: (filePath: string) => Promise<string>
	getFileStats: (filePath: string) => Promise<{ size: number; lastModified: string }>
	syncFile: (filePath: string, fileName: string, folderId: number, userId?: number) => Promise<{
		file_path: string
		file_name: string
		file_hash: string
		folder_id: number
		user_id: number
		file_size: number
		last_modified: string
	}>
	getDirectoryFiles: (directoryPath: string) => Promise<Array<{ filePath: string; fileName: string }>>
	bulkSyncFiles: (files: Array<{ filePath: string; fileName: string; folderId: number }>, userId?: number) => Promise<Array<{
		file_path: string
		file_name: string
		file_hash: string
		folder_id: number
		user_id: number
		file_size: number
		last_modified: string
	}>>
	syncDirectoryFiles: (directoryPath: string, folderId: number, userId?: number) => Promise<Array<{
		file_path: string
		file_name: string
		file_hash: string
		folder_id: number
		user_id: number
		file_size: number
		last_modified: string
	}>>
	
	// Generic sync-related functions
	on: (channel: string, callback: (data: unknown) => void) => void
	removeListener: (channel: string, callback: (data: unknown) => void) => void
	invoke: (channel: string, data: unknown) => Promise<unknown>
}

declare global {
	interface Window {
		BloopAPI: IBloopAPI
	}
}
