// API service for communicating with the backend
import { generateFileHash } from '../util/file-hash'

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

export interface FileSyncRequest {
	file_path: string
	file_name: string
	file_hash: string
	folder_id: number
	user_id: number
	file_size: number
	last_modified: string
}

export interface SyncResult {
	file_path: string
	file_id?: number
	action: string
	status: 'success' | 'error'
	error?: string
}

export interface BulkSyncResponse {
	processed: number
	successful: number
	failed: number
	results: SyncResult[]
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
		directoryStructure: any
	): Promise<void> {
		const syncNode = async (node: any, currentPath: string = '') => {
			// Check if node and children exist and children is a Map
			if (!node || !node.children || typeof node.children.entries !== 'function') {
				console.warn('Invalid node structure, skipping:', node)
				return
			}

			for (const [name, childNode] of node.children.entries()) {
				const fullPath = currentPath ? `${currentPath}/${name}` : name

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

	// Sync a single file using Electron IPC
	async syncFile(
		filePath: string,
		fileName: string,
		folderId: number,
		userId: number = 1
	): Promise<SyncResult> {
		try {
			if (typeof window !== 'undefined' && window.BloopAPI) {
				// Get file metadata using Electron
				const syncData = await window.BloopAPI.syncFile(filePath, fileName, folderId, userId)
				
				// Send to backend API
				const response = await fetch(`${this.baseUrl}/files/sync`, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify(syncData),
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
			} else {
				throw new Error('Electron API not available')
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

	// Bulk sync multiple files using Electron IPC
	async bulkSyncFiles(
		files: Array<{ filePath: string; fileName: string; folderId: number }>,
		userId: number = 1
	): Promise<BulkSyncResponse> {
		try {
			if (typeof window !== 'undefined' && window.BloopAPI) {
				// Get file metadata using Electron
				const syncRequests = await window.BloopAPI.bulkSyncFiles(files, userId)

				// Send to backend API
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
			} else {
				throw new Error('Electron API not available')
			}
		} catch (error) {
			console.error('Failed to bulk sync files:', error)
			throw error
		}
	}

	// Get all files in a directory and sync them using Electron IPC
	async syncDirectoryFiles(
		directoryPath: string,
		folderId: number,
		userId: number = 1
	): Promise<BulkSyncResponse> {
		try {
			if (typeof window !== 'undefined' && window.BloopAPI) {
				// Get file metadata using Electron
				const syncRequests = await window.BloopAPI.syncDirectoryFiles(directoryPath, folderId, userId)

				// Send to backend API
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
					throw new Error(`Failed to sync directory files: ${response.statusText}`)
				}

				return response.json()
			} else {
				throw new Error('Electron API not available')
			}
		} catch (error) {
			console.error('Failed to sync directory files:', error)
			throw error
		}
	}

	// Handle directory changes using Electron IPC
	async handleDirectoryChange(
		event: string,
		filePath: string,
		userId: number = 1
	): Promise<void> {
		try {
			if (typeof window !== 'undefined' && window.BloopAPI) {
				if (event === 'add' || event === 'change') {
					// Get file stats to check if it's a file
					const stats = await window.BloopAPI.getFileStats(filePath)
					if (stats) {
						// Find the appropriate folder for this file
						const folders = await this.getFolders(userId)
						const fileName = filePath.split('/').pop() || filePath.split('\\').pop() || ''
						const dirPath = filePath.substring(0, filePath.lastIndexOf('/')) || filePath.substring(0, filePath.lastIndexOf('\\'))

						// Find matching folder by path
						const folder = folders.find(f => {
							return dirPath.startsWith(f.folder_path)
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
			} else {
				throw new Error('Electron API not available')
			}
		} catch (error) {
			console.error(`Failed to handle directory change for ${filePath}:`, error)
		}
	}
}

export const apiService = new ApiService()
