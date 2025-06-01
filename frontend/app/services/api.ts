// API service for communicating with the backend
import path from 'path'

const BASE_URL = 'http://localhost:8000'

export interface FileData {
	id: number
	folder_id: number
	file_name: string
	file_hash: string
	file_summary: string
	directory: string
}

export interface FolderData {
	id: number
	folder_name: string
	folder_path: string
	file_count: number
}

export interface User {
	id: number
	username: string
}

class ApiService {
	private baseUrl: string

	constructor(baseUrl: string = BASE_URL) {
		this.baseUrl = baseUrl
	}

	async createUser(username: string): Promise<User> {
		const response = await fetch(`${this.baseUrl}/users`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({ username }),
		})

		if (!response.ok) {
			throw new Error(`Failed to create user: ${response.statusText}`)
		}

		return response.json()
	}

	async createFolder(
		folderName: string,
		folderPath: string,
		userId: number
	): Promise<{ message: string; folder_id: number; folder_path: string }> {
		const response = await fetch(`${this.baseUrl}/folders`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				folder_name: folderName,
				folder_path: folderPath,
				user_id: userId,
			}),
		})

		if (!response.ok) {
			throw new Error(`Failed to create folder: ${response.statusText}`)
		}

		return response.json()
	}

	async getFolders(userId: number = 1): Promise<FolderData[]> {
		const response = await fetch(`${this.baseUrl}/folders?user_id=${userId}`)

		if (!response.ok) {
			throw new Error(`Failed to fetch folders: ${response.statusText}`)
		}

		return response.json()
	}

	async deleteFolder(
		folderId: number
	): Promise<{ message: string; folder_id: number }> {
		const response = await fetch(`${this.baseUrl}/folders/${folderId}`, {
			method: 'DELETE',
		})

		if (!response.ok) {
			throw new Error(`Failed to delete folder: ${response.statusText}`)
		}

		return response.json()
	}

	async linkFilesToFolder(
		folderId: number,
		fileIds: number[]
	): Promise<{
		message: string
		folder_id: number
		linked_file_ids: number[]
	}> {
		const response = await fetch(
			`${this.baseUrl}/folders/${folderId}/link_files`,
			{
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify(fileIds),
			}
		)

		if (!response.ok) {
			throw new Error(`Failed to link files to folder: ${response.statusText}`)
		}

		return response.json()
	}

	async uploadFile(
		file: File,
		userId: number,
		folderId: number
	): Promise<{ message: string; file_id: number; file_hash: string }> {
		const formData = new FormData()
		formData.append('file', file)
		formData.append('user_id', userId.toString())
		formData.append('folder_id', folderId.toString())

		const response = await fetch(`${this.baseUrl}/files/upload`, {
			method: 'POST',
			body: formData,
		})

		if (!response.ok) {
			throw new Error(`Failed to upload file: ${response.statusText}`)
		}

		return response.json()
	}

	async getFiles(userId: number = 1): Promise<FileData[]> {
		const response = await fetch(`${this.baseUrl}/files?user_id=${userId}`)

		if (!response.ok) {
			throw new Error(`Failed to fetch files: ${response.statusText}`)
		}

		return response.json()
	}

	// Check if folder already exists by path
	async folderExists(
		folderPath: string,
		userId: number = 1
	): Promise<FolderData | null> {
		const folders = await this.getFolders(userId)
		return folders.find(folder => folder.folder_path === folderPath) || null
	}

	// Create folder only if it doesn't exist
	async createFolderIfNotExists(
		folderName: string,
		folderPath: string,
		userId: number
	): Promise<FolderData | null> {
		const existing = await this.folderExists(folderPath, userId)
		if (existing) {
			return existing
		}

		try {
			const result = await this.createFolder(folderName, folderPath, userId)
			return {
				id: result.folder_id,
				folder_name: folderName,
				folder_path: folderPath,
				file_count: 0,
			}
		} catch (error) {
			console.error('Failed to create folder:', error)
			return null
		}
	}

	// Sync entire directory structure with backend
	async syncDirectoryStructure(
		userId: number,
		rootPath: string,
		directoryStructure: any
	): Promise<void> {
		const syncNode = async (node: any, currentPath: string = '') => {
			for (const [name, childNode] of node.children.entries()) {
				const fullPath = currentPath ? path.join(currentPath, name) : name

				if (!childNode.is_file) {
					// It's a directory, create folder in backend
					await this.createFolderIfNotExists(name, fullPath, userId)
					// Recursively sync subdirectories
					await syncNode(childNode, fullPath)
				}
			}
		}

		await syncNode(directoryStructure)
	}

	// Check if file exists by hash
	async checkFileByHash(
		fileHash: string,
		userId: number = 1
	): Promise<{
		exists: boolean
		file_id?: number
		file_name?: string
		file_path?: string
		folder_id?: number
	}> {
		const response = await fetch(
			`${this.baseUrl}/files/check-hash/${fileHash}?user_id=${userId}`
		)

		if (!response.ok) {
			throw new Error(`Failed to check file hash: ${response.statusText}`)
		}

		return response.json()
	}

	// Sync a single file from file system
	async syncFile(
		filePath: string,
		fileName: string,
		folderId: number,
		userId: number = 1
	): Promise<SyncResult> {
		try {
			// Generate file hash
			const fileHash = await generateFileHash(filePath)
			const stats = fs.statSync(filePath)

			const syncRequest: FileSyncRequest = {
				file_path: filePath,
				file_name: fileName,
				file_hash: fileHash,
				folder_id: folderId,
				user_id: userId,
				file_size: stats.size,
				last_modified: stats.mtime.toISOString(),
			}

			const response = await fetch(`${this.baseUrl}/files/sync`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify(syncRequest),
			})

			if (!response.ok) {
				throw new Error(`Failed to sync file: ${response.statusText}`)
			}

			const result = await response.json()
			return {
				file_path: filePath,
				file_id: result.file_id,
				action: result.action,
				status: 'success',
			}
		} catch (error) {
			console.error('Failed to sync file:', error)
			return {
				file_path: filePath,
				action: 'error',
				status: 'error',
				error: error instanceof Error ? error.message : 'Unknown error',
			}
		}
	}

	// Bulk sync multiple files
	async bulkSyncFiles(
		files: Array<{ filePath: string; fileName: string; folderId: number }>,
		userId: number = 1
	): Promise<BulkSyncResponse> {
		try {
			// Prepare sync requests with file hashes
			const syncRequests: FileSyncRequest[] = []

			for (const file of files) {
				try {
					const fileHash = await generateFileHash(file.filePath)
					const stats = fs.statSync(file.filePath)

					syncRequests.push({
						file_path: file.filePath,
						file_name: file.fileName,
						file_hash: fileHash,
						folder_id: file.folderId,
						user_id: userId,
						file_size: stats.size,
						last_modified: stats.mtime.toISOString(),
					})
				} catch (error) {
					console.error(`Failed to process file ${file.filePath}:`, error)
					// Continue with other files
				}
			}

			const response = await fetch(`${this.baseUrl}/files/bulk-sync`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					files: syncRequests,
					user_id: userId,
				}),
			})

			if (!response.ok) {
				throw new Error(`Failed to bulk sync files: ${response.statusText}`)
			}

			return response.json()
		} catch (error) {
			console.error('Failed to bulk sync files:', error)
			throw error
		}
	}

	// Get all files in a directory and sync them
	async syncDirectoryFiles(
		directoryPath: string,
		folderId: number,
		userId: number = 1
	): Promise<BulkSyncResponse> {
		try {
			const files = fs.readdirSync(directoryPath, { withFileTypes: true })
			const fileList = files
				.filter(dirent => dirent.isFile())
				.map(dirent => ({
					filePath: path.join(directoryPath, dirent.name),
					fileName: dirent.name,
					folderId: folderId,
				}))

			return this.bulkSyncFiles(fileList, userId)
		} catch (error) {
			console.error('Failed to sync directory files:', error)
			throw error
		}
	}

	// Sync files when directory changes are detected
	async handleDirectoryChange(
		event: string,
		filePath: string,
		userId: number = 1
	): Promise<void> {
		try {
			if (event === 'add' || event === 'change') {
				// File was added or changed
				const stats = fs.statSync(filePath)
				if (stats.isFile()) {
					// Find the appropriate folder for this file
					const folders = await this.getFolders(userId)
					const fileName = path.basename(filePath)
					const dirPath = path.dirname(filePath)

					// Find matching folder by path
					const folder = folders.find(f => {
						const folderAbsolutePath = path.resolve(f.folder_path)
						const fileDir = path.resolve(dirPath)
						return fileDir.startsWith(folderAbsolutePath)
					})

					if (folder) {
						await this.syncFile(filePath, fileName, folder.id, userId)
					} else {
						console.warn(`No matching folder found for file: ${filePath}`)
					}
				}
			}
			// Note: We don't handle 'unlink' events as we want to keep file records
			// for undo functionality as mentioned in the technical design
		} catch (error) {
			console.error(`Failed to handle directory change for ${filePath}:`, error)
		}
	}
}

export const apiService = new ApiService()
