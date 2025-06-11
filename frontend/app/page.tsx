'use client'

import styles from './page.module.css'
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
		<div className={styles.wrapper}>
			<main className={styles.main}>
				<div style={{ margin: '24px 0', width: '100%' }}>
					<button
						onClick={handleSelectDirectory}
						style={{
							padding: '12px 24px',
							borderRadius: '6px',
							background: '#8be9fd',
							color: '#222',
							border: 'none',
							marginRight: '16px',
							cursor: 'pointer',
							fontSize: '14px',
							fontWeight: 'bold',
						}}
					>
						Select Directory
					</button>
					{watching && dirPath && (
						<span style={{ color: '#50fa7b', fontSize: '14px' }}>
							Watching: {dirPath}
						</span>
					)}
					{status && (
						<div
							style={{
								color: '#ff79c6',
								marginTop: '8px',
								fontSize: '12px',
							}}
						>
							Status: {status}
						</div>
					)}
				</div>

				<FileTree watchedDir={dirPath} />
			</main>
		</div>
	)
}
