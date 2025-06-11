'use client'

import { useState, useEffect } from 'react'
import { apiService, FileData, FolderData } from '../services/api'

interface FileTreeProps {
	watchedDir: string | null
}

export default function FileTree({ watchedDir }: FileTreeProps) {
	const [files, setFiles] = useState<FileData[]>([])
	const [folders, setFolders] = useState<FolderData[]>([])
	const [expandedFolders, setExpandedFolders] = useState<Set<number>>(new Set())

	useEffect(() => {
		if (watchedDir) {
			syncData()
		}
	}, [watchedDir])

	const syncData = async () => {
		try {
			const [fileList, folderList] = await Promise.all([
				apiService.getFiles(1),
				apiService.getFolders(1),
			])
			setFiles(fileList)
			setFolders(folderList)
		} catch (error) {
			console.error('Failed to sync data:', error)
		}
	}

	const toggleFolder = (folderId: number) => {
		const newExpanded = new Set(expandedFolders)
		if (newExpanded.has(folderId)) {
			newExpanded.delete(folderId)
		} else {
			newExpanded.add(folderId)
		}
		setExpandedFolders(newExpanded)
	}

	const getFolderFiles = (folderId: number) => {
		return files.filter(file => file.folder_id === folderId)
	}

	if (!watchedDir) {
		return (
			<div
				style={{
					color: '#888',
					textAlign: 'center',
					padding: '40px 20px',
					background: '#222',
					borderRadius: '8px',
					margin: '20px 0',
				}}
			>
				No directory selected
			</div>
		)
	}

	return (
		<div
			style={{
				background: '#222',
				borderRadius: '8px',
				padding: '16px',
				margin: '20px 0',
				maxHeight: '600px',
				overflowY: 'auto',
			}}
		>
			<div
				style={{
					display: 'flex',
					justifyContent: 'space-between',
					alignItems: 'center',
					marginBottom: '16px',
					borderBottom: '1px solid #444',
					paddingBottom: '12px',
				}}
			>
				<h3 style={{ color: '#8be9fd', margin: 0 }}>📁 {watchedDir}</h3>
				<button
					onClick={syncData}
					style={{
						padding: '6px 12px',
						borderRadius: '4px',
						background: '#50fa7b',
						color: '#222',
						border: 'none',
						fontSize: '12px',
						cursor: 'pointer',
					}}
				>
					Refresh
				</button>
			</div>

			{folders.length === 0 ? (
				<div style={{ color: '#888', textAlign: 'center', padding: '20px' }}>
					No folders found in backend
				</div>
			) : (
				<div>
					{folders.map(folder => {
						const folderFiles = getFolderFiles(folder.id)
						const isExpanded = expandedFolders.has(folder.id)

						return (
							<div key={folder.id} style={{ marginBottom: '8px' }}>
								<div
									onClick={() => toggleFolder(folder.id)}
									style={{
										display: 'flex',
										alignItems: 'center',
										padding: '8px 12px',
										background: '#333',
										borderRadius: '4px',
										cursor: 'pointer',
										color: '#fff',
										fontSize: '14px',
									}}
								>
									<span style={{ marginRight: '8px', fontSize: '12px' }}>
										{isExpanded ? '📂' : '📁'}
									</span>
									<span style={{ flex: 1 }}>{folder.folder_name}</span>
									<span
										style={{
											color: '#8be9fd',
											fontSize: '12px',
											marginLeft: '8px',
										}}
									>
										{folderFiles.length} files
									</span>
								</div>

								{isExpanded && folderFiles.length > 0 && (
									<div
										style={{
											marginLeft: '20px',
											marginTop: '4px',
											borderLeft: '2px solid #444',
											paddingLeft: '12px',
										}}
									>
										{folderFiles.map(file => (
											<div
												key={file.id}
												style={{
													padding: '6px 8px',
													background: '#2a2a2a',
													borderRadius: '3px',
													marginBottom: '2px',
													fontSize: '12px',
												}}
											>
												<div
													style={{
														color: '#fff',
														fontWeight: 'bold',
														marginBottom: '2px',
													}}
												>
													📄 {file.file_name}
												</div>
												{file.file_summary && (
													<div
														style={{
															color: '#ccc',
															fontSize: '11px',
															marginBottom: '2px',
														}}
													>
														{file.file_summary}
													</div>
												)}
												<div style={{ color: '#888', fontSize: '10px' }}>
													{file.directory}
												</div>
											</div>
										))}
									</div>
								)}
							</div>
						)
					})}
				</div>
			)}
		</div>
	)
}
