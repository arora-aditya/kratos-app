'use client'

import { useState, useEffect } from 'react'
import { apiService, FileData, FolderData } from '../services/api'
import { Button } from '../../components/ui/button'
import { RefreshCw, Folder, FolderOpen, FileText } from 'lucide-react'
import { cn } from '../../lib/utils'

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
			<div className="text-comment text-center p-10 bg-gray-800 rounded-lg my-5">
				No directory selected
			</div>
		)
	}

	return (
		<div className="bg-gray-800 rounded-lg p-4 my-5 max-h-[600px] overflow-y-auto">
			<div className="flex justify-between items-center mb-4 border-b border-gray-600 pb-3">
				<h3 className="text-cyan font-semibold text-lg flex items-center gap-2 m-0">
					<Folder className="w-5 h-5" />
					{watchedDir}
				</h3>
				<Button onClick={syncData} size="sm" className="gap-2">
					<RefreshCw className="w-4 h-4" />
					Refresh
				</Button>
			</div>

			{folders.length === 0 ? (
				<div className="text-comment text-center py-5">
					No folders found in backend
				</div>
			) : (
				<div className="space-y-2">
					{folders.map(folder => {
						const folderFiles = getFolderFiles(folder.id)
						const isExpanded = expandedFolders.has(folder.id)

						return (
							<div key={folder.id}>
								<div
									onClick={() => toggleFolder(folder.id)}
									className={cn(
										'flex items-center p-3 bg-gray-700 rounded cursor-pointer transition-colors',
										'hover:bg-gray-600 text-foreground'
									)}
								>
									{isExpanded ? (
										<FolderOpen className="w-4 h-4 mr-2 text-cyan" />
									) : (
										<Folder className="w-4 h-4 mr-2 text-cyan" />
									)}
									<span className="flex-1 text-sm font-medium">
										{folder.folder_name}
									</span>
									<span className="text-cyan text-xs ml-2">
										{folderFiles.length} files
									</span>
								</div>

								{isExpanded && folderFiles.length > 0 && (
									<div className="ml-5 mt-1 border-l-2 border-gray-600 pl-3 space-y-1">
										{folderFiles.map(file => (
											<div
												key={file.id}
												className="p-2 bg-gray-900 rounded text-xs"
											>
												<div className="text-foreground font-medium mb-1 flex items-center gap-2">
													<FileText className="w-3 h-3" />
													{file.file_name}
												</div>
												{file.file_summary && (
													<div className="text-gray-400 text-xs mb-1">
														{file.file_summary}
													</div>
												)}
												<div className="text-comment text-xs">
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
