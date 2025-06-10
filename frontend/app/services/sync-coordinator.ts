import { apiService } from './api'
import { directory, updateDirectory } from '../util/directory'
import path from 'path'

class SyncCoordinator {
	private userId: number = 1
	private isInitialSyncRunning: boolean = false

	constructor() {
		// Listen for sync events from main process
		if (typeof window !== 'undefined' && window.BloopAPI) {
			this.setupEventListeners()
		}
	}

	private setupEventListeners() {
		// Listen for initial sync requests
		window.BloopAPI.on('sync:initial', this.handleInitialSync.bind(this))

		// Listen for file change sync requests
		window.BloopAPI.on('sync:file-change', this.handleFileChange.bind(this))

		// Listen for directory updates to maintain structure
		window.BloopAPI.on(
			'directory:update',
			this.handleDirectoryUpdate.bind(this)
		)
	}

	private async handleInitialSync(data: { dirPath: string }) {
		if (this.isInitialSyncRunning) {
			console.log('Initial sync already running, skipping...')
			return
		}

		try {
			this.isInitialSyncRunning = true
			console.log(`Starting initial sync for directory: ${data.dirPath}`)

			// Update the watched directory
			directory.watchedDir = data.dirPath

			// Create or get the root folder
			const rootFolderName = path.basename(data.dirPath)
			const rootFolder = await apiService.createFolderIfNotExists(
				rootFolderName,
				data.dirPath,
				this.userId
			)

			if (!rootFolder) {
				throw new Error('Failed to create root folder')
			}

			// Sync the directory structure with backend
			await apiService.syncDirectoryStructure(
				this.userId,
				directory.structure
			)

			// Get all folders and sync their files
			const folders = await apiService.getFolders(this.userId)

			for (const folder of folders) {
				try {
					const fullFolderPath = path.resolve(folder.folder_path)
					if (fullFolderPath.startsWith(path.resolve(data.dirPath))) {
						console.log(`Syncing files in folder: ${fullFolderPath}`)
						const syncResult = await apiService.syncDirectoryFiles(
							fullFolderPath,
							folder.id,
							this.userId
						)
						console.log(
							`Sync result for ${fullFolderPath}:`,
							syncResult.results.map((result) => result.action)
						)
					}
				} catch (error) {
					console.error(`Failed to sync folder ${folder.folder_path}:`, error)
				}
			}

			// Notify main process of completion
			window.BloopAPI.invoke('sync:completed', {
				type: 'initial',
				success: true,
				details: { dirPath: data.dirPath },
			})

			console.log(`Initial sync completed for: ${data.dirPath}`)
		} catch (error) {
			console.error('Initial sync failed:', error)

			// Notify main process of error
			window.BloopAPI.invoke('sync:error', {
				type: 'initial',
				error: error instanceof Error ? error.message : 'Unknown error',
			})
		} finally {
			this.isInitialSyncRunning = false
		}
	}

	private async handleFileChange(data: { event: string; filePath: string }) {
		try {
			console.log(`Handling file change: ${data.event} - ${data.filePath}`)

			await apiService.handleDirectoryChange(
				data.event,
				data.filePath,
				this.userId
			)

			// Notify main process of completion
			window.BloopAPI.invoke('sync:completed', {
				type: 'file-change',
				success: true,
				details: { event: data.event, filePath: data.filePath },
			})
		} catch (error) {
			console.error(`Failed to handle file change: ${data.filePath}`, error)

			// Notify main process of error
			window.BloopAPI.invoke('sync:error', {
				type: 'file-change',
				error: error instanceof Error ? error.message : 'Unknown error',
				filePath: data.filePath,
			})
		}
	}

	private handleDirectoryUpdate(data: { event: string; filePath: string }) {
		// Update the in-memory directory structure
		updateDirectory(data.event, data.filePath)
	}

	// Manual sync trigger for UI
	async triggerManualSync(dirPath: string): Promise<void> {
		return this.handleInitialSync({ dirPath })
	}

	// Get sync status
	isInitialSyncInProgress(): boolean {
		return this.isInitialSyncRunning
	}
}

// Create singleton instance
export const syncCoordinator = new SyncCoordinator()
