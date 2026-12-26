'use client'

import { useEffect, useState } from 'react'
import FileTree from './components/FileTree'
import { syncCoordinator } from './services/sync-coordinator'

export default function Home() {
	const [dirPath, setDirPath] = useState<string | null>(null)
	const [watching, setWatching] = useState(false)
	const [status, setStatus] = useState('')

	useEffect(() => {
		if (!window.BloopAPI) return

		// Set up file change listeners
		const unsubscribeFileChanges = window.BloopAPI.onFileChangesBatch(data => {
			console.log(
				'File changes batch received:',
				data.changes.length,
				'changes'
			)
			// Sync changes with backend through sync coordinator
			syncCoordinator.handleFileChangesBatch(data.changes)
		})

		const unsubscribeScanComplete = window.BloopAPI.onDirectoryScanComplete(
			data => {
				console.log('Directory scan completed:', data.dirPath)
				setStatus('Directory scan completed')
				// Trigger initial sync with backend
				syncCoordinator.handleInitialSync(data.dirPath)
			}
		)

		// Check for default watched directory
		window.BloopAPI.getDefaultWatchedDir().then(async savedDirPath => {
			if (savedDirPath) {
				setDirPath(savedDirPath)
				setWatching(true)
				setStatus('Watching directory...')
			}
		})

		return () => {
			unsubscribeFileChanges?.()
			unsubscribeScanComplete?.()
		}
	}, [])

	const handleSelectDirectory = async () => {
		setStatus('Selecting directory...')
		const selected = await window.BloopAPI.selectDirectory()
		if (selected) {
			setDirPath(selected)
			try {
				const msg = await window.BloopAPI.watchDirectory(selected)
				setWatching(true)
				setStatus(msg)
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

				<FileTree watchedDir={dirPath} />
			</main>
		</div>
	)
}
