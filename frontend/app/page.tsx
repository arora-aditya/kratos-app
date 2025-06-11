'use client'

import { useEffect, useState } from 'react'
import FileTree from './components/FileTree'
import { syncCoordinator } from './services/sync-coordinator'
import { Button } from '../components/ui/button'
import { FolderOpen, Eye } from 'lucide-react'

export default function Home() {
	const [dirPath, setDirPath] = useState<string | null>(null)
	const [watching, setWatching] = useState(false)
	const [status, setStatus] = useState('')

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
			}
		})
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
		<div className="min-h-screen bg-background text-foreground font-sans">
			<main className="container mx-auto px-4 py-8">
				<div className="mb-6 w-full">
					<Button onClick={handleSelectDirectory} className="mr-4 gap-2">
						<FolderOpen className="w-4 h-4" />
						Select Directory
					</Button>
					{watching && dirPath && (
						<span className="text-green text-sm flex items-center gap-1">
							<Eye className="w-4 h-4" />
							Watching: {dirPath}
						</span>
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
