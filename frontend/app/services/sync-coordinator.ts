import { apiService, SyncAction } from './api'
import path from 'path'

class SyncCoordinator {
	private userId: number = 1
	private isInitialSyncRunning: boolean = false
	private processingQueue = new Set<string>()

	// Handle different sync action types
	private handleSyncAction(
		action: SyncAction,
		fileName: string,
		filePath: string
	) {
		switch (action) {
			case 'created':
				console.log(`✨ File created: ${fileName}`)
				break
			case 'updated':
				console.log(`📁 File moved/updated: ${fileName}`)
				break
			case 'content_updated':
				console.log(`📝 File content updated: ${fileName}`)
				break
			case 'exists':
				console.log(`✓ File already exists: ${fileName}`)
				break
			default:
				console.log(`? Unknown sync action (${action}): ${fileName}`)
				break
		}
	}

	// Handle batched file changes from Electron
	async handleFileChangesBatch(
		changes: Array<{ event: string; filePath: string }>
	) {
		console.log(`Processing ${changes.length} file changes`)

		for (const change of changes) {
			// Skip if already processing this file
			if (this.processingQueue.has(change.filePath)) {
				continue
			}

			this.processingQueue.add(change.filePath)

			try {
				await this.processFileChange(change.event, change.filePath)
			} catch (error) {
				console.error(
					`Failed to process file change: ${change.filePath}`,
					error
				)
			} finally {
				// Remove from queue after a delay to prevent rapid re-processing
				setTimeout(() => {
					this.processingQueue.delete(change.filePath)
				}, 1000)
			}
		}
	}

	// Process individual file change
	private async processFileChange(event: string, filePath: string) {
		console.log(`Processing file change: ${event} - ${filePath}`)

		if (event === 'addDir') {
			// Handle new directory
			await this.handleDirectoryAdd(filePath)
		} else if (event === 'add' || event === 'change') {
			// Handle file add/change
			await this.handleFileAdd(filePath)
		} else if (event === 'unlinkDir') {
			// Handle directory removal
			console.log(`Directory removed: ${filePath}`)
		} else if (event === 'unlink') {
			// Handle file removal
			console.log(`File removed: ${filePath}`)
		}
	}

	// Handle directory addition
	private async handleDirectoryAdd(dirPath: string) {
		try {
			const folderName = path.basename(dirPath)
			console.log(`Creating folder: ${folderName} at ${dirPath}`)

			await apiService.createFolderIfNotExists(folderName, dirPath, this.userId)
		} catch (error) {
			console.error(`Failed to create folder for ${dirPath}:`, error)
		}
	}

	// Handle file addition
	private async handleFileAdd(filePath: string) {
		try {
			const fileName = path.basename(filePath)
			const dirPath = path.dirname(filePath)

			// First ensure the parent folder exists
			const folderName = path.basename(dirPath)
			const folder = await apiService.createFolderIfNotExists(
				folderName,
				dirPath,
				this.userId
			)

			if (folder) {
				console.log(`File added: ${fileName} in folder ${folder.folder_name}`)

				// Actually sync the file to the backend
				const syncResult = await apiService.syncFile(
					filePath,
					fileName,
					folder.id,
					this.userId
				)
				this.handleSyncAction(syncResult.action, fileName, filePath)
			}
		} catch (error) {
			console.error(`Failed to handle file add for ${filePath}:`, error)
		}
	}

	// Handle initial directory sync
	async handleInitialSync(dirPath: string) {
		if (this.isInitialSyncRunning) {
			console.log('Initial sync already running, skipping...')
			return
		}

		try {
			this.isInitialSyncRunning = true
			console.log(`Starting initial sync for directory: ${dirPath}`)

			// Create or get the root folder
			const rootFolderName = path.basename(dirPath)
			await apiService.createFolderIfNotExists(
				rootFolderName,
				dirPath,
				this.userId
			)

			console.log(`Initial sync completed for: ${dirPath}`)
		} catch (error) {
			console.error('Initial sync failed:', error)
		} finally {
			this.isInitialSyncRunning = false
		}
	}

	// Get sync status
	isInitialSyncInProgress(): boolean {
		return this.isInitialSyncRunning
	}

	// Get processing queue size
	getQueueSize(): number {
		return this.processingQueue.size
	}
}

// Create singleton instance
export const syncCoordinator = new SyncCoordinator()
