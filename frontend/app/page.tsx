'use client'

import styles from './page.module.css'
import { useEffect, useState } from 'react'
import path from 'path'
import { updateDirectory, directory } from './util/directory'
import { apiService, FileData, FolderData } from './services/api'
import { syncCoordinator } from './services/sync-coordinator'

export default function Home() {
	const [dirPath, setDirPath] = useState('')
	const [watching, setWatching] = useState(false)
	const [events, setEvents] = useState<{ event: string; filePath: string }[]>(
		[]
	)
	const [status, setStatus] = useState('')
	const [files, setFiles] = useState<FileData[]>([])
	const [folders, setFolders] = useState<FolderData[]>([])
	const [selectedFile, setSelectedFile] = useState<File | null>(null)
	const [selectedFolder, setSelectedFolder] = useState<number | null>(null)
	const [uploading, setUploading] = useState(false)
	const [newFolderName, setNewFolderName] = useState('')
	const [showCreateFolder, setShowCreateFolder] = useState(false)
	const [syncStatus, setSyncStatus] = useState('')

	useEffect(() => {
		if (!window.BloopAPI) return

		// Initialize sync coordinator
		console.log('Initializing sync coordinator...')

		window.BloopAPI.onDirectoryUpdate(data => {
			setEvents(prev => [data, ...prev])
			updateDirectory(data.event, data.filePath)
			// Sync when directory changes - handle all files and folders
			handleDirectoryChange(data.event, data.filePath)
		})

		window.BloopAPI.getDefaultWatchedDir().then(async dirPath => {
			if (dirPath) {
				setDirPath(dirPath)
				setWatching(true)
				directory.watchedDir = dirPath
				setSyncStatus('Performing initial sync...')

				// Let the sync coordinator handle the initial sync
				try {
					await syncCoordinator.triggerManualSync(dirPath)
					setSyncStatus('Initial sync completed')
					// Also sync the UI
					await syncAll()
				} catch (error) {
					console.error('Initial sync failed:', error)
					setSyncStatus('Initial sync failed')
				}
			}
		})

		// Initial sync
		syncAll()
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [])

	const syncDirectoryOnStartup = async (watchedDir: string) => {
		try {
			// Sync the current directory structure to backend
			await apiService.syncDirectoryStructure(
				1,
				watchedDir,
				directory.structure
			)
			// Then sync folders to update UI
			await syncFolders()
		} catch (error) {
			console.error('Failed to sync directory on startup:', error)
		}
	}

	const handleDirectoryChange = async (event: string, filePath: string) => {
		try {
			if (event === 'addDir') {
				// Create folder in backend when directory is added
				const folderName = path.basename(filePath)
				const relativePath = dirPath
					? path.relative(dirPath, filePath)
					: filePath

				// For nested folders, ensure parent folders exist first
				const pathParts = relativePath
					.split(path.sep)
					.filter(part => part !== '')
				let currentPath = ''

				for (const part of pathParts) {
					currentPath = currentPath ? path.join(currentPath, part) : part
					await apiService.createFolderIfNotExists(part, currentPath, 1)
				}

				await syncFolders()
			} else if (event === 'add') {
				// For now, just sync - in future we could auto-upload files
				await syncFiles()
			} else if (event === 'unlinkDir') {
				// Handle folder deletion - sync folders
				await syncFolders()
			}
		} catch (error) {
			console.error('Error handling directory change:', error)
		}
	}

	const syncAll = async () => {
		await Promise.all([syncFiles(), syncFolders()])
		// Also sync the entire directory structure from frontend to backend
		if (dirPath) {
			await apiService.syncDirectoryStructure(1, dirPath, directory.structure)
		}
	}

	const syncFiles = async () => {
		try {
			const fileList = await apiService.getFiles(1) // Using user ID 1
			setFiles(fileList)
		} catch (error) {
			console.error('Failed to sync files:', error)
		}
	}

	const syncFolders = async () => {
		try {
			const folderList = await apiService.getFolders(1) // Using user ID 1
			setFolders(folderList)
		} catch (error) {
			console.error('Failed to sync folders:', error)
		}
	}

	const handleCreateFolder = async () => {
		if (!newFolderName.trim()) return

		try {
			await apiService.createFolderIfNotExists(newFolderName, newFolderName, 1)
			setNewFolderName('')
			setShowCreateFolder(false)
			await syncFolders()
			setStatus('Folder created successfully')
		} catch (error) {
			console.error('Failed to create folder:', error)
			setStatus('Failed to create folder')
		}
	}

	const handleFileUpload = async () => {
		if (!selectedFile || !selectedFolder) return

		setUploading(true)
		try {
			await apiService.uploadFile(selectedFile, 1, selectedFolder)
			setSelectedFile(null)
			await syncFiles() // Refresh file list
			setStatus('File uploaded successfully')
		} catch (error) {
			console.error('Upload failed:', error)
			setStatus('Upload failed')
		} finally {
			setUploading(false)
		}
	}

	const handleSelectDirectory = async () => {
		setStatus('')
		const selected = await window.BloopAPI.selectDirectory()
		if (selected) {
			setDirPath(selected)
			directory.watchedDir = selected
			try {
				const msg = await window.BloopAPI.watchDirectory(selected)
				setWatching(true)
				setStatus(msg)
				// Sync the new directory structure with backend
				await syncDirectoryOnStartup(selected)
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
							padding: '8px 16px',
							borderRadius: 4,
							background: '#8be9fd',
							color: '#222',
							border: 'none',
							marginRight: 8,
						}}
					>
						Select Folder
					</button>
					{dirPath && (
						<span style={{ color: '#fff', marginRight: 16 }}>
							Watching: {dirPath}
						</span>
					)}
					{status && <span style={{ color: '#50fa7b' }}>{status}</span>}
					{syncStatus && (
						<span style={{ color: '#ff79c6', marginLeft: 16 }}>
							Sync: {syncStatus}
						</span>
					)}
				</div>

				{/* Folder Management Section */}
				<div
					style={{
						margin: '24px 0',
						width: '100%',
						background: '#333',
						borderRadius: 8,
						padding: 16,
					}}
				>
					<div
						style={{
							display: 'flex',
							justifyContent: 'space-between',
							alignItems: 'center',
							marginBottom: 16,
						}}
					>
						<h4 style={{ color: '#8be9fd', margin: 0 }}>
							Folders ({folders.length})
						</h4>
						<button
							onClick={() => setShowCreateFolder(!showCreateFolder)}
							style={{
								padding: '6px 12px',
								borderRadius: 4,
								background: '#8be9fd',
								color: '#222',
								border: 'none',
								fontSize: 12,
							}}
						>
							{showCreateFolder ? 'Cancel' : 'New Folder'}
						</button>
					</div>

					{showCreateFolder && (
						<div
							style={{
								display: 'flex',
								gap: 8,
								marginBottom: 16,
								alignItems: 'center',
							}}
						>
							<input
								type="text"
								placeholder="Folder name"
								value={newFolderName}
								onChange={e => setNewFolderName(e.target.value)}
								style={{
									padding: '6px 8px',
									borderRadius: 4,
									border: 'none',
									background: '#444',
									color: '#fff',
									flex: 1,
								}}
							/>
							<button
								onClick={handleCreateFolder}
								disabled={!newFolderName.trim()}
								style={{
									padding: '6px 12px',
									borderRadius: 4,
									background: newFolderName.trim() ? '#50fa7b' : '#666',
									color: '#222',
									border: 'none',
									cursor: newFolderName.trim() ? 'pointer' : 'not-allowed',
								}}
							>
								Create
							</button>
						</div>
					)}

					{folders.length > 0 ? (
						<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
							{folders.map(folder => (
								<div
									key={folder.id}
									onClick={() => setSelectedFolder(folder.id)}
									style={{
										background:
											selectedFolder === folder.id ? '#50fa7b' : '#444',
										color: selectedFolder === folder.id ? '#222' : '#fff',
										padding: '8px 12px',
										borderRadius: 4,
										cursor: 'pointer',
										fontSize: 12,
										border:
											selectedFolder === folder.id
												? '2px solid #50fa7b'
												: '2px solid transparent',
									}}
								>
									📁 {folder.folder_name} ({folder.file_count})
								</div>
							))}
						</div>
					) : (
						<div style={{ color: '#888', textAlign: 'center', padding: 20 }}>
							No folders created yet
						</div>
					)}
				</div>

				{/* File Upload Section */}
				<div
					style={{
						margin: '24px 0',
						width: '100%',
						background: '#333',
						borderRadius: 8,
						padding: 16,
					}}
				>
					<h4 style={{ color: '#8be9fd', marginBottom: 16 }}>Upload File</h4>
					<div
						style={{
							display: 'flex',
							gap: 8,
							alignItems: 'center',
							flexWrap: 'wrap',
						}}
					>
						<input
							type="file"
							onChange={e => setSelectedFile(e.target.files?.[0] || null)}
							style={{ color: '#fff' }}
						/>
						{selectedFolder && (
							<span style={{ color: '#50fa7b', fontSize: 12 }}>
								→ {folders.find(f => f.id === selectedFolder)?.folder_name}
							</span>
						)}
						<button
							onClick={handleFileUpload}
							disabled={!selectedFile || !selectedFolder || uploading}
							style={{
								padding: '8px 16px',
								borderRadius: 4,
								background:
									selectedFile && selectedFolder && !uploading
										? '#50fa7b'
										: '#666',
								color: '#222',
								border: 'none',
								cursor:
									selectedFile && selectedFolder && !uploading
										? 'pointer'
										: 'not-allowed',
							}}
						>
							{uploading ? 'Uploading...' : 'Upload'}
						</button>
						<button
							onClick={syncAll}
							style={{
								padding: '8px 16px',
								borderRadius: 4,
								background: '#ff79c6',
								color: '#222',
								border: 'none',
							}}
						>
							Sync Directory
						</button>
					</div>
					{!selectedFolder && (
						<div style={{ color: '#ff7979', fontSize: 12, marginTop: 8 }}>
							Please select a folder first
						</div>
					)}
				</div>

				{/* File List Section */}
				<div
					style={{
						margin: '24px 0',
						width: '100%',
						background: '#333',
						borderRadius: 8,
						padding: 16,
					}}
				>
					<h4 style={{ color: '#8be9fd', marginBottom: 16 }}>
						Files ({files.length})
					</h4>
					{files.length > 0 ? (
						<div style={{ maxHeight: 300, overflowY: 'auto' }}>
							{files.map(file => {
								const folderName =
									folders.find(f => f.id === file.folder_id)?.folder_name ||
									'Unknown Folder'
								return (
									<div
										key={file.id}
										style={{
											background: '#444',
											borderRadius: 4,
											padding: 12,
											marginBottom: 8,
										}}
									>
										<div
											style={{
												display: 'flex',
												justifyContent: 'space-between',
												alignItems: 'center',
												marginBottom: 4,
											}}
										>
											<div style={{ color: '#fff', fontWeight: 'bold' }}>
												{file.file_name}
											</div>
											<div style={{ color: '#50fa7b', fontSize: 11 }}>
												📁 {folderName}
											</div>
										</div>
										<div
											style={{ color: '#ccc', fontSize: 12, marginBottom: 4 }}
										>
											Directory: {file.directory}
										</div>
										<div style={{ color: '#888', fontSize: 11 }}>
											{file.file_summary}
										</div>
									</div>
								)
							})}
						</div>
					) : (
						<div style={{ color: '#888', textAlign: 'center', padding: 20 }}>
							No files uploaded yet
						</div>
					)}
				</div>

				{watching && (
					<div
						style={{
							width: '100%',
							maxHeight: 300,
							overflowY: 'auto',
							background: '#222',
							borderRadius: 8,
							padding: 12,
						}}
					>
						<h4 style={{ color: '#8be9fd' }}>Directory Events</h4>
						<ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
							{events.map((ev, idx) => (
								<li
									key={idx}
									style={{ color: '#fff', fontSize: 13, marginBottom: 4 }}
								>
									<strong>{ev.event}</strong>: {ev.filePath}
								</li>
							))}
						</ul>
					</div>
				)}
			</main>
		</div>
	)
}
