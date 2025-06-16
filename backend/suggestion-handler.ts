import {
	fileOperations,
	MoveOperation,
	BulkMoveResult,
} from './file-operations'

interface FileNode {
	is_file: boolean
	children?: Map<string, FileNode>
}

export interface FolderMoveSuggestion {
	id: string
	sourceFolder: string
	destinationFolder: string
	files: string[]
	reason: string
	confidence: number
	status: 'pending' | 'accepted' | 'declined' | 'editing'
	createdAt: Date
}

export interface SuggestionResponse {
	suggestionId: string
	action: 'accept' | 'decline' | 'edit'
	customDestination?: string
}

export interface SuggestionExecutionResult {
	suggestionId: string
	success: boolean
	moveResults?: BulkMoveResult
	error?: string
}

export class SuggestionHandler {
	private suggestions: Map<string, FolderMoveSuggestion> = new Map()
	private suggestionCallbacks: ((
		suggestions: FolderMoveSuggestion[]
	) => void)[] = []

	/**
	 * Generate mock suggestions for demonstration
	 * In a real implementation, this would call an AI service
	 */
	generateSuggestions(
		watchedDirectory: string,
		fileStructure: FileNode
	): FolderMoveSuggestion[] {
		const suggestions: FolderMoveSuggestion[] = []

		// Mock suggestion 1: Move image files to a dedicated Images folder
		const imageFiles = this.findFilesByExtension(fileStructure, [
			'.jpg',
			'.jpeg',
			'.png',
			'.gif',
			'.webp',
		])
		if (imageFiles.length > 0) {
			suggestions.push({
				id: 'suggestion-images-' + Date.now(),
				sourceFolder: 'Mixed files',
				destinationFolder: `${watchedDirectory}/Images`,
				files: imageFiles,
				reason: 'Group image files together for better organization',
				confidence: 0.85,
				status: 'pending',
				createdAt: new Date(),
			})
		}

		// Mock suggestion 2: Move document files to Documents folder
		const documentFiles = this.findFilesByExtension(fileStructure, [
			'.pdf',
			'.doc',
			'.docx',
			'.txt',
			'.md',
		])
		if (documentFiles.length > 0) {
			suggestions.push({
				id: 'suggestion-docs-' + Date.now(),
				sourceFolder: 'Mixed files',
				destinationFolder: `${watchedDirectory}/Documents`,
				files: documentFiles,
				reason: 'Organize document files for easier access',
				confidence: 0.9,
				status: 'pending',
				createdAt: new Date(),
			})
		}

		// Mock suggestion 3: Move code files to Source folder
		const codeFiles = this.findFilesByExtension(fileStructure, [
			'.js',
			'.ts',
			'.py',
			'.java',
			'.cpp',
			'.c',
		])
		if (codeFiles.length > 0) {
			suggestions.push({
				id: 'suggestion-code-' + Date.now(),
				sourceFolder: 'Mixed files',
				destinationFolder: `${watchedDirectory}/Source`,
				files: codeFiles,
				reason: 'Keep source code files organized separately',
				confidence: 0.8,
				status: 'pending',
				createdAt: new Date(),
			})
		}

		// Store suggestions
		suggestions.forEach(suggestion => {
			this.suggestions.set(suggestion.id, suggestion)
		})

		// Notify listeners
		this.notifyListeners()

		return suggestions
	}

	/**
	 * Find files by extension in the file structure
	 */
	private findFilesByExtension(
		node: FileNode,
		extensions: string[],
		currentPath: string = '',
		foundFiles: string[] = []
	): string[] {
		if (!node || !node.children) return foundFiles

		for (const [name, childNode] of node.children.entries()) {
			const fullPath = currentPath ? `${currentPath}/${name}` : name

			if (childNode.is_file) {
				const ext = name.toLowerCase().substring(name.lastIndexOf('.'))
				if (extensions.includes(ext)) {
					foundFiles.push(fullPath)
				}
			} else {
				// Recursively check subdirectories
				this.findFilesByExtension(childNode, extensions, fullPath, foundFiles)
			}
		}

		return foundFiles
	}

	/**
	 * Get all pending suggestions
	 */
	getPendingSuggestions(): FolderMoveSuggestion[] {
		return Array.from(this.suggestions.values()).filter(
			s => s.status === 'pending'
		)
	}

	/**
	 * Get all suggestions
	 */
	getAllSuggestions(): FolderMoveSuggestion[] {
		return Array.from(this.suggestions.values())
	}

	/**
	 * Get a specific suggestion by ID
	 */
	getSuggestion(id: string): FolderMoveSuggestion | undefined {
		return this.suggestions.get(id)
	}

	/**
	 * Handle user response to a suggestion
	 */
	async handleSuggestionResponse(
		response: SuggestionResponse
	): Promise<SuggestionExecutionResult> {
		const suggestion = this.suggestions.get(response.suggestionId)
		if (!suggestion) {
			return {
				suggestionId: response.suggestionId,
				success: false,
				error: 'Suggestion not found',
			}
		}

		switch (response.action) {
			case 'accept':
				return this.executeSuggestion(suggestion)

			case 'edit':
				if (response.customDestination) {
					const editedSuggestion = {
						...suggestion,
						destinationFolder: response.customDestination,
						status: 'pending' as const,
					}
					this.suggestions.set(suggestion.id, editedSuggestion)
					this.notifyListeners()
					return this.executeSuggestion(editedSuggestion)
				}
				return {
					suggestionId: response.suggestionId,
					success: false,
					error: 'Custom destination required for edit action',
				}

			case 'decline':
				suggestion.status = 'declined'
				this.suggestions.set(suggestion.id, suggestion)
				this.notifyListeners()
				return {
					suggestionId: response.suggestionId,
					success: true,
				}

			default:
				return {
					suggestionId: response.suggestionId,
					success: false,
					error: 'Invalid action',
				}
		}
	}

	/**
	 * Execute a suggestion by moving the files
	 */
	private async executeSuggestion(
		suggestion: FolderMoveSuggestion
	): Promise<SuggestionExecutionResult> {
		try {
			// Create move operations for all files
			const moveOperations: MoveOperation[] = suggestion.files.map(
				filePath => ({
					sourceFilePath: filePath,
					destinationFolderPath: suggestion.destinationFolder,
					fileName: filePath.split('/').pop() || '',
				})
			)

			// Execute the moves
			const moveResults = await fileOperations.moveFiles(moveOperations)

			// Update suggestion status
			suggestion.status =
				moveResults.failed.length === 0 ? 'accepted' : 'pending'
			this.suggestions.set(suggestion.id, suggestion)
			this.notifyListeners()

			return {
				suggestionId: suggestion.id,
				success: moveResults.failed.length === 0,
				moveResults,
				error:
					moveResults.failed.length > 0
						? `${moveResults.failed.length} files failed to move`
						: undefined,
			}
		} catch (error) {
			return {
				suggestionId: suggestion.id,
				success: false,
				error: error instanceof Error ? error.message : 'Unknown error',
			}
		}
	}

	/**
	 * Remove a suggestion
	 */
	removeSuggestion(id: string): boolean {
		const deleted = this.suggestions.delete(id)
		if (deleted) {
			this.notifyListeners()
		}
		return deleted
	}

	/**
	 * Clear all suggestions
	 */
	clearSuggestions(): void {
		this.suggestions.clear()
		this.notifyListeners()
	}

	/**
	 * Register a callback to be notified when suggestions change
	 */
	onSuggestionsChanged(
		callback: (suggestions: FolderMoveSuggestion[]) => void
	): void {
		this.suggestionCallbacks.push(callback)
	}

	/**
	 * Notify all listeners that suggestions have changed
	 */
	private notifyListeners(): void {
		const allSuggestions = this.getAllSuggestions()
		this.suggestionCallbacks.forEach(callback => {
			try {
				callback(allSuggestions)
			} catch (error) {
				console.error('Error in suggestion callback:', error)
			}
		})
	}

	/**
	 * Get suggestion statistics
	 */
	getStats(): {
		total: number
		pending: number
		accepted: number
		declined: number
	} {
		const suggestions = Array.from(this.suggestions.values())
		return {
			total: suggestions.length,
			pending: suggestions.filter(s => s.status === 'pending').length,
			accepted: suggestions.filter(s => s.status === 'accepted').length,
			declined: suggestions.filter(s => s.status === 'declined').length,
		}
	}
}

export const suggestionHandler = new SuggestionHandler()
