'use client'

import { useEffect, useState } from 'react'
import FileTree from './components/FileTree'
import FolderMoveSuggestions from './components/FolderMoveSuggestions'
import { syncCoordinator } from './services/sync-coordinator'
import { apiService, FileData } from './services/api'

export default function Home() {
	const [dirPath, setDirPath] = useState<string | null>(null)
	const [watching, setWatching] = useState(false)
	const [status, setStatus] = useState('')
	const [files, setFiles] = useState<FileData[]>([])
	const [refreshTrigger, setRefreshTrigger] = useState(0)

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

		window.BloopAPI.onDirectoryScanComplete(data => {
			console.log('Directory scan completed:', data.dirPath)
			setStatus('Directory scan completed')
			// Trigger initial sync with backend
			syncCoordinator.handleInitialSync(data.dirPath)
		})

		// Check for default watched directory
		window.BloopAPI.getDefaultWatchedDir().then(async savedDirPath => {
			if (savedDirPath) {
				setDirPath(savedDirPath)
				setWatching(true)
				setStatus('Watching directory...')
				loadFiles()
			}
		})
	}, [])

	// Load files when directory changes or refresh is triggered
	useEffect(() => {
		if (dirPath && watching) {
			loadFiles()
		}
	}, [dirPath, watching, refreshTrigger])

	const loadFiles = async () => {
		try {
			const fileList = await apiService.getFiles(1)
			setFiles(fileList)
		} catch (error) {
			console.error('Failed to load files:', error)
		}
	}

	const handleSelectDirectory = async () => {
		setStatus('Selecting directory...')
		const selected = await window.BloopAPI.selectDirectory()
		if (selected) {
			setDirPath(selected)
			try {
				const msg = await window.BloopAPI.watchDirectory(selected)
				setWatching(true)
				setStatus(msg)
				loadFiles()
			} catch (e) {
				setStatus('Failed to watch directory')
			}
		}
	}

	const handleSuggestionAccepted = () => {
		// Refresh files after a suggestion is accepted
		setRefreshTrigger(prev => prev + 1)
	}

	return (
		<div className="absolute top-0 left-0 m-0 w-full h-full flex flex-col bg-background">
			{/* Header */}
			<div className="flex justify-center py-6">
				<div className="w-full max-w-6xl px-4">
					<div className="flex items-center justify-between">
						<div>
							<button
								onClick={handleSelectDirectory}
								className="px-6 py-3 rounded-md bg-cyan text-black border-none mr-4 cursor-pointer text-sm font-bold"
							>
								Select Directory
							</button>
							{watching && dirPath && (
								<span className="text-green text-sm">Watching: {dirPath}</span>
							)}
						</div>
						{status && (
							<div className="text-pink text-xs">Status: {status}</div>
						)}
					</div>
				</div>
			</div>

			{/* Main Content */}
			<div className="flex-1 flex justify-center px-4 pb-6">
				<div className="w-full max-w-6xl flex gap-6">
					{/* File Tree */}
					<div className="flex-1">
						<FileTree watchedDir={dirPath} />
					</div>

					{/* Suggestions Panel */}
					{watching && files.length > 0 && (
						<div className="flex-shrink-0">
							<FolderMoveSuggestions
								files={files}
								onSuggestionAccepted={handleSuggestionAccepted}
							/>
						</div>
					)}
				</div>
			</div>
		</div>
	)
}
