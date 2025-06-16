import * as fs from 'fs'
import * as path from 'path'

export interface MoveOperation {
	sourceFilePath: string
	destinationFolderPath: string
	fileName: string
}

export interface MoveResult {
	success: boolean
	error?: string
	originalPath: string
	newPath: string
}

export interface BulkMoveResult {
	successful: MoveResult[]
	failed: MoveResult[]
	totalFiles: number
}

export class FileOperations {
	/**
	 * Move a single file to a new directory
	 */
	async moveFile(operation: MoveOperation): Promise<MoveResult> {
		const { sourceFilePath, destinationFolderPath, fileName } = operation
		const newFilePath = path.join(destinationFolderPath, fileName)

		try {
			// Check if source file exists
			if (!fs.existsSync(sourceFilePath)) {
				return {
					success: false,
					error: 'Source file does not exist',
					originalPath: sourceFilePath,
					newPath: newFilePath,
				}
			}

			// Create destination directory if it doesn't exist
			if (!fs.existsSync(destinationFolderPath)) {
				fs.mkdirSync(destinationFolderPath, { recursive: true })
			}

			// Check if destination file already exists
			if (fs.existsSync(newFilePath)) {
				return {
					success: false,
					error: 'Destination file already exists',
					originalPath: sourceFilePath,
					newPath: newFilePath,
				}
			}

			// Perform the move operation
			fs.renameSync(sourceFilePath, newFilePath)

			return {
				success: true,
				originalPath: sourceFilePath,
				newPath: newFilePath,
			}
		} catch (error) {
			return {
				success: false,
				error: error instanceof Error ? error.message : 'Unknown error',
				originalPath: sourceFilePath,
				newPath: newFilePath,
			}
		}
	}

	/**
	 * Move multiple files in a batch operation
	 */
	async moveFiles(operations: MoveOperation[]): Promise<BulkMoveResult> {
		const successful: MoveResult[] = []
		const failed: MoveResult[] = []

		for (const operation of operations) {
			const result = await this.moveFile(operation)
			if (result.success) {
				successful.push(result)
			} else {
				failed.push(result)
			}
		}

		return {
			successful,
			failed,
			totalFiles: operations.length,
		}
	}

	/**
	 * Copy a file to a new location (useful for testing moves)
	 */
	async copyFile(
		sourceFilePath: string,
		destinationPath: string
	): Promise<MoveResult> {
		try {
			if (!fs.existsSync(sourceFilePath)) {
				return {
					success: false,
					error: 'Source file does not exist',
					originalPath: sourceFilePath,
					newPath: destinationPath,
				}
			}

			const destinationDir = path.dirname(destinationPath)
			if (!fs.existsSync(destinationDir)) {
				fs.mkdirSync(destinationDir, { recursive: true })
			}

			fs.copyFileSync(sourceFilePath, destinationPath)

			return {
				success: true,
				originalPath: sourceFilePath,
				newPath: destinationPath,
			}
		} catch (error) {
			return {
				success: false,
				error: error instanceof Error ? error.message : 'Unknown error',
				originalPath: sourceFilePath,
				newPath: destinationPath,
			}
		}
	}

	/**
	 * Rollback a move operation by moving the file back
	 */
	async rollbackMove(moveResult: MoveResult): Promise<MoveResult> {
		if (!moveResult.success) {
			return {
				success: false,
				error: 'Cannot rollback a failed move operation',
				originalPath: moveResult.newPath,
				newPath: moveResult.originalPath,
			}
		}

		return this.moveFile({
			sourceFilePath: moveResult.newPath,
			destinationFolderPath: path.dirname(moveResult.originalPath),
			fileName: path.basename(moveResult.originalPath),
		})
	}

	/**
	 * Create a directory if it doesn't exist
	 */
	async ensureDirectory(dirPath: string): Promise<boolean> {
		try {
			if (!fs.existsSync(dirPath)) {
				fs.mkdirSync(dirPath, { recursive: true })
			}
			return true
		} catch (error) {
			console.error('Failed to create directory:', error)
			return false
		}
	}

	/**
	 * Check if a file move is safe (no conflicts)
	 */
	validateMoveOperation(operation: MoveOperation): {
		isValid: boolean
		error?: string
	} {
		const { sourceFilePath, destinationFolderPath, fileName } = operation
		const newFilePath = path.join(destinationFolderPath, fileName)

		if (!fs.existsSync(sourceFilePath)) {
			return { isValid: false, error: 'Source file does not exist' }
		}

		if (fs.existsSync(newFilePath)) {
			return { isValid: false, error: 'Destination file already exists' }
		}

		// Check if source and destination are the same
		if (path.resolve(sourceFilePath) === path.resolve(newFilePath)) {
			return { isValid: false, error: 'Source and destination are the same' }
		}

		return { isValid: true }
	}

	/**
	 * Get file information for move preview
	 */
	getFileInfo(filePath: string): {
		exists: boolean
		name: string
		size: number
		lastModified: Date
		directory: string
	} | null {
		try {
			if (!fs.existsSync(filePath)) {
				return null
			}

			const stats = fs.statSync(filePath)
			return {
				exists: true,
				name: path.basename(filePath),
				size: stats.size,
				lastModified: stats.mtime,
				directory: path.dirname(filePath),
			}
		} catch (error) {
			return null
		}
	}
}

export const fileOperations = new FileOperations()
