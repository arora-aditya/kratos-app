'use client'

import { useEffect, useState, useCallback } from 'react'
import FileTree from './components/FileTree'
import SearchBar from './components/SearchBar'
import { syncCoordinator } from './services/sync-coordinator'
import { useSearch } from './hooks/useSearch'
import { apiService } from './services/api'

export default function Home() {
	const [dirPath, setDirPath] = useState<string | null>(null)
	const [watching, setWatching] = useState(false)
	const [status, setStatus] = useState('')

	const {
		searchQuery,
		searchResults,
		isSearching,
		hasSearchQuery,
		performSearch,
		clearSearch,
		initializeSearch,
	} = useSearch()

	// Helper function to handle search initialization with error handling
	const handleSearchInitialization = useCallback(
		async (context: string) => {
			try {
				const files = await apiService.getFiles(1)
				initializeSearch(files)
			} catch (error) {
				console.error(`Failed to initialize search (${context}):`, error)
			}
		},
		[initializeSearch]
	)

	useEffect(() => {
		if (!window.BloopAPI) return

		// Set up file change listeners
		window.BloopAPI.onFileChangesBatch(data => {
			console.log(
				'File changes batch received:',
				data.changes.length,
				'changes'
			)
			// Sync changes with backend through sync coordinator
			syncCoordinator.handleFileChangesBatch(data.changes)
		})

		window.BloopAPI.onDirectoryScanComplete(async data => {
			console.log('Directory scan completed:', data.dirPath)
			setStatus('Directory scan completed')
			// Trigger initial sync with backend
			syncCoordinator.handleInitialSync(data.dirPath)

			// Initialize search with file data
			await handleSearchInitialization('directory scan complete')
		})

		// Check for default watched directory
		window.BloopAPI.getDefaultWatchedDir().then(async savedDirPath => {
			if (savedDirPath) {
				setDirPath(savedDirPath)
				setWatching(true)
				setStatus('Watching directory...')

				// Initialize search for existing directory
				await handleSearchInitialization('default watched directory')
			}
		})
	}, [handleSearchInitialization])

	const handleSelectDirectory = async () => {
		setStatus('Selecting directory...')
		const selected = await window.BloopAPI.selectDirectory()
		if (selected) {
			setDirPath(selected)
			try {
				const msg = await window.BloopAPI.watchDirectory(selected)
				setWatching(true)
				setStatus(msg)

				// Initialize search after directory selection
				setTimeout(async () => {
					await handleSearchInitialization('directory selection')
				}, 1000)
			} catch (e) {
				setStatus('Failed to watch directory')
			}
		}
	}

	return (
		<div className="absolute top-0 left-0 m-0 w-full h-full flex flex-col items-center bg-background">
			<main className="h-auto w-[700px] my-auto p-0 rounded-round flex flex-col items-center font-code text-foreground">
				<div className="my-6 w-full">
					<button
						onClick={handleSelectDirectory}
						className="px-6 py-3 rounded-md bg-cyan text-black border-none mr-4 cursor-pointer text-sm font-bold"
					>
						Select Directory
					</button>
					{watching && dirPath && (
						<span className="text-green text-sm">Watching: {dirPath}</span>
					)}
					{status && (
						<div className="text-pink mt-2 text-xs">Status: {status}</div>
					)}
				</div>

				{watching && dirPath && (
					<div className="w-full mb-4">
						<SearchBar
							onSearch={performSearch}
							placeholder="Search files by name or summary..."
						/>
						{hasSearchQuery && (
							<div className="flex items-center justify-between text-xs text-gray-400 mt-2">
								<span>
									{isSearching
										? 'Searching...'
										: `${searchResults.length} results found`}
								</span>
								{hasSearchQuery && (
									<button
										onClick={clearSearch}
										className="text-cyan hover:text-white transition-colors"
									>
										Clear search
									</button>
								)}
							</div>
						)}
					</div>
				)}

				<FileTree
					watchedDir={dirPath}
					searchResults={searchResults}
					isSearchMode={hasSearchQuery}
					searchQuery={searchQuery}
				/>
			</main>
		</div>
	)
}
