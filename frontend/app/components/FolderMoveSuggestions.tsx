'use client'

import { useState, useEffect } from 'react'
import { apiService, FileData, FolderMoveSuggestion } from '../services/api'
import SuggestionItem from './SuggestionItem'

interface FolderMoveSuggestionsProps {
	files: FileData[]
	onSuggestionAccepted: () => void
}

export default function FolderMoveSuggestions({
	files,
	onSuggestionAccepted,
}: FolderMoveSuggestionsProps) {
	const [suggestions, setSuggestions] = useState<FolderMoveSuggestion[]>([])
	const [loading, setLoading] = useState(false)

	useEffect(() => {
		if (files.length > 0) {
			generateSuggestions()
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [files])

	const generateSuggestions = async () => {
		setLoading(true)
		try {
			// Generate suggestions directly from files with directory suggestions
			const newSuggestions = apiService.generateFolderMoveSuggestions(files)
			setSuggestions(newSuggestions)
		} catch (error) {
			console.error('Failed to generate suggestions:', error)
		} finally {
			setLoading(false)
		}
	}

	const handleSuggestionAction = async (
		suggestionId: string,
		action: 'accept' | 'decline' | 'edit',
		customDestination?: string
	) => {
		const suggestion = suggestions.find(s => s.id === suggestionId)
		if (!suggestion) return

		if (action === 'accept' || action === 'edit') {
			setLoading(true)
			try {
				// Use custom destination if provided (from edit action), otherwise use suggested directory
				const targetDirectory =
					customDestination || suggestion.suggestedDirectory
				const folderName = targetDirectory.split('/').pop() || 'New Folder'

				// Create folder if it doesn't exist and get folder ID
				const folderResponse = await apiService.createFolderIfNotExists(
					folderName,
					targetDirectory,
					1
				)

				if (folderResponse) {
					// Create the physical directory and move files
					if (typeof window !== 'undefined' && window.BloopAPI) {
						try {
							// Get the current watched directory and folder data
							const [watchedDir, folders] = await Promise.all([
								window.BloopAPI.getDefaultWatchedDir(),
								apiService.getFolders(1),
							])

							if (watchedDir) {
								// Create the full path within the watched directory
								const fullPath = `${watchedDir}/${targetDirectory}`
								await window.BloopAPI.createDirectory(fullPath)

								// Move files to the new directory
								const moveOperations = suggestion.files
									.map(file => {
										// Find the current folder for this file
										const currentFolder = folders.find(
											folder => folder.id === file.folder_id
										)
										if (!currentFolder) {
											console.warn(
												`Could not find folder for file ${file.file_name}`
											)
											return null
										}

										return {
											sourceFilePath: `${currentFolder.folder_path}/${file.file_name}`,
											destinationFolderPath: fullPath,
											fileName: file.file_name,
										}
									})
									.filter(Boolean) as Array<{
									sourceFilePath: string
									destinationFolderPath: string
									fileName: string
								}>

								if (moveOperations.length > 0) {
									const moveResult =
										await window.BloopAPI.moveFiles(moveOperations)

									if (moveResult.failed.length > 0) {
										console.warn(
											'Some files failed to move:',
											moveResult.failed
										)
									}

									// Update the database to link files to the new folder
									if (moveResult.successful.length > 0) {
										try {
											const fileIds = suggestion.files.map(file => file.id)
											await apiService.linkFilesToFolder(
												folderResponse.id,
												fileIds
											)
										} catch (error) {
											console.warn('Failed to update file folder links:', error)
										}
									}
								}

								// Note: Directory and file sync will happen automatically through the file watcher
							}
						} catch (error) {
							console.warn('Failed to create directory or move files:', error)
							// Continue with the operation even if directory creation or file moves fail
						}
					}

					// Update suggestion status - file moves will be handled by directory sync
					setSuggestions(prev =>
						prev.map(s =>
							s.id === suggestionId ? { ...s, status: 'accepted' as const } : s
						)
					)
					onSuggestionAccepted()
				}
			} catch (error) {
				console.error('Failed to accept suggestion:', error)
			} finally {
				setLoading(false)
			}
		} else if (action === 'decline') {
			setSuggestions(prev =>
				prev.map(s =>
					s.id === suggestionId ? { ...s, status: 'declined' as const } : s
				)
			)
		}
	}

	const pendingSuggestions = suggestions.filter(s => s.status === 'pending')

	if (loading) {
		return (
			<div className="w-80 bg-gray-800 rounded-lg p-4 border-l-4 border-cyan">
				<div className="flex items-center justify-center h-32">
					<div className="text-cyan">Loading suggestions...</div>
				</div>
			</div>
		)
	}

	if (pendingSuggestions.length === 0) {
		return (
			<div className="w-80 bg-gray-800 rounded-lg p-4 border-l-4 border-gray-600">
				<h3 className="text-cyan text-lg font-bold mb-4">
					📁 Folder Suggestions
				</h3>
				<div className="text-gray-400 text-center py-8">
					{suggestions.length === 0
						? 'No suggestions available'
						: 'All suggestions processed'}
				</div>
			</div>
		)
	}

	return (
		<div className="w-80 bg-gray-800 rounded-lg p-4 border-l-4 border-cyan">
			<div className="flex items-center justify-between mb-4">
				<h3 className="text-cyan text-lg font-bold">📁 Folder Suggestions</h3>
				<span className="text-xs text-gray-400 bg-gray-700 px-2 py-1 rounded">
					{pendingSuggestions.length} pending
				</span>
			</div>

			<div className="space-y-3 max-h-[500px] overflow-y-auto">
				{pendingSuggestions.map(suggestion => (
					<SuggestionItem
						key={suggestion.id}
						suggestion={suggestion}
						onAction={handleSuggestionAction}
						disabled={loading}
					/>
				))}
			</div>

			{suggestions.some(s => s.status !== 'pending') && (
				<div className="mt-4 pt-4 border-t border-gray-600">
					<div className="text-xs text-gray-400">
						{suggestions.filter(s => s.status === 'accepted').length} accepted,{' '}
						{suggestions.filter(s => s.status === 'declined').length} declined
					</div>
				</div>
			)}
		</div>
	)
}
