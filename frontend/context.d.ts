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
	// Sync-related functions
	on: (channel: string, callback: (data: unknown) => void) => void
	removeListener: (channel: string, callback: (data: unknown) => void) => void
	invoke: (channel: string, data: unknown) => Promise<unknown>
}

declare global {
	interface Window {
		BloopAPI: IBloopAPI
	}
}
