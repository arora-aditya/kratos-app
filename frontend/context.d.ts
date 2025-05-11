/* ********************************************************************
 *   Declaration file for the API exposed over the context bridge
 *********************************************************************/

export interface IBloopAPI {
	foo: string
	ping: () => Promise<string>
	watchDirectory: (dirPath: string) => Promise<string>
	onDirectoryUpdate: (callback: (data: { event: string; filePath: string }) => void) => void
	selectDirectory: () => Promise<string | null>
	getDefaultWatchedDir: () => Promise<string | null>
}

declare global {
	interface Window {
		BloopAPI: IBloopAPI
	}
}
