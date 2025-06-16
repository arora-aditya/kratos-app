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

export type SyncAction =
	| 'created'
	| 'updated'
	| 'exists'
	| 'content_updated'
	| 'error'

export interface SyncResult {
	file_path: string
	file_id?: number
	action: SyncAction
	status: 'success' | 'error'
	error?: string
}

export interface BulkSyncResponse {
	processed: number
	successful: number
	failed: number
	results: SyncResult[]
}

export interface FolderMoveSuggestion {
	id: string
	suggestedDirectory: string
	files: FileData[]
	reason: string
	status: 'pending' | 'accepted' | 'declined'
	createdAt: string
}

export interface SuggestionResponse {
	suggestionId: string
	action: 'accept' | 'decline' | 'edit'
	customDestination?: string
}

export interface MoveFilesRequest {
	files: Array<{
		fileId: number
		newFolderId: number
	}>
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
			if (
				!node ||
				!node.children ||
				typeof node.children.entries !== 'function'
			) {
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
				const syncData = await window.BloopAPI.syncFile(
					filePath,
					fileName,
					folderId,
					userId
				)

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

	// Generate folder move suggestions based on files with directory suggestions from backend
	generateFolderMoveSuggestions(files: FileData[]): FolderMoveSuggestion[] {
		const suggestionMap = new Map<string, FileData[]>()

		// Group files by their suggested directory (file.directory is the suggested directory from backend)
		files.forEach(file => {
			// Only include files that have a suggested directory from the backend
			if (file.directory && file.directory.trim() !== '') {
				if (!suggestionMap.has(file.directory)) {
					suggestionMap.set(file.directory, [])
				}
				suggestionMap.get(file.directory)!.push(file)
			}
		})

		// Convert to suggestions - only create suggestions for directories with files
		const suggestions: FolderMoveSuggestion[] = []
		let index = 0

		for (const [directory, dirFiles] of Array.from(suggestionMap.entries())) {
			if (dirFiles.length > 0) {
				// Determine file types for better reason text
				const fileTypes = dirFiles
					.map(f => f.file_name.split('.').pop())
					.filter(Boolean)
				const uniqueTypes = Array.from(new Set(fileTypes))
				const typeText =
					uniqueTypes.length > 2
						? `${uniqueTypes.length} different file types`
						: uniqueTypes.join(', ')

				suggestions.push({
					id: `suggestion-${index++}-${Date.now()}`,
					suggestedDirectory: directory,
					files: dirFiles,
					reason: `Move ${dirFiles.length} ${typeText} files to ${directory}`,
					status: 'pending',
					createdAt: new Date().toISOString(),
				})
			}
		}

		return suggestions
	}

	// Move files to new folders
	async moveFiles(moveRequest: MoveFilesRequest): Promise<{
		success: boolean
		movedFiles: number
		errors: string[]
	}> {
		try {
			const response = await fetch(`${this.baseUrl}/files/move`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify(moveRequest),
			})

			if (!response.ok) {
				throw new Error(`Failed to move files: ${response.statusText}`)
			}

			return response.json()
		} catch (error) {
			return {
				success: false,
				movedFiles: 0,
				errors: [error instanceof Error ? error.message : 'Unknown error'],
			}
		}
	}
}

export const apiService = new ApiService()
