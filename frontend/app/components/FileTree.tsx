'use client'

import { useState, useEffect } from 'react'
import { apiService, FileData, FolderData } from '../services/api'
import { SearchResult } from '../services/bm25-search'

interface FileTreeProps {
	watchedDir: string | null
	searchResults?: SearchResult[]
	isSearchMode?: boolean
	searchQuery?: string
}

export default function FileTree({
	watchedDir,
	searchResults = [],
	isSearchMode = false,
	searchQuery = '',
}: FileTreeProps) {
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
			<div className="text-gray-500 text-center py-10 px-5 bg-gray-800 rounded-lg my-5">
				No directory selected
			</div>
		)
	}

	if (isSearchMode) {
		return (
			<div className="bg-gray-800 rounded-lg p-4 my-5 max-h-[600px] overflow-y-auto">
				<div className="flex justify-between items-center mb-4 border-b border-gray-600 pb-3">
					<h3 className="text-cyan m-0">🔍 Search Results</h3>
					<span className="text-gray-400 text-xs">
						{searchResults.length} results found
					</span>
				</div>

				{searchResults.length === 0 ? (
					<div className="text-gray-500 text-center py-5">
						{searchQuery
							? 'No files match your search'
							: 'Enter a search query to find files'}
					</div>
				) : (
					<div className="space-y-2">
						{searchResults.map(result => (
							<div
								key={result.file.id}
								className="p-3 bg-gray-900 rounded-lg border border-gray-700"
							>
								<div className="flex items-start justify-between mb-2">
									<div className="text-white font-bold text-sm flex items-center">
										📄 {result.file.file_name}
										<span className="ml-2 px-2 py-0.5 bg-cyan text-black text-[10px] rounded">
											Score: {result.score.toFixed(2)}
										</span>
									</div>
									<div className="flex gap-1">
										{result.matchedFields.map(field => (
											<span
												key={field}
												className="px-1.5 py-0.5 bg-green text-black text-[9px] rounded"
											>
												{field === 'fileName' ? 'Name' : 'Summary'}
											</span>
										))}
									</div>
								</div>

								{result.highlightedSummary && (
									<div
										className="text-gray-300 text-[11px] mb-2 leading-relaxed"
										dangerouslySetInnerHTML={{
											__html: result.highlightedSummary,
										}}
									/>
								)}

								<div className="text-gray-500 text-[10px] flex items-center justify-between">
									<span>{result.file.directory}</span>
									<span>Folder ID: {result.file.folder_id}</span>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		)
	}

	return (
		<div className="bg-gray-800 rounded-lg p-4 my-5 max-h-[600px] overflow-y-auto">
			<div className="flex justify-between items-center mb-4 border-b border-gray-600 pb-3">
				<h3 className="text-cyan m-0">📁 {watchedDir}</h3>
				<button
					onClick={syncData}
					className="px-3 py-1.5 rounded bg-green text-black border-none text-xs cursor-pointer"
				>
					Refresh
				</button>
			</div>

			{folders.length === 0 ? (
				<div className="text-gray-500 text-center py-5">
					No folders found in backend
				</div>
			) : (
				<div>
					{folders.map(folder => {
						const folderFiles = getFolderFiles(folder.id)
						const isExpanded = expandedFolders.has(folder.id)

						return (
							<div key={folder.id} className="mb-2">
								<div
									onClick={() => toggleFolder(folder.id)}
									className="flex items-center py-2 px-3 bg-gray-700 rounded cursor-pointer text-white text-sm"
								>
									<span className="mr-2 text-xs">
										{isExpanded ? '📂' : '📁'}
									</span>
									<span className="flex-1">{folder.folder_name}</span>
									<span className="text-cyan text-xs ml-2">
										{folderFiles.length} files
									</span>
								</div>

								{isExpanded && folderFiles.length > 0 && (
									<div className="ml-5 mt-1 border-l-2 border-gray-600 pl-3">
										{folderFiles.map(file => (
											<div
												key={file.id}
												className="p-2 bg-gray-900 rounded-sm mb-0.5 text-xs"
											>
												<div className="text-white font-bold mb-0.5">
													📄 {file.file_name}
												</div>
												{file.file_summary && (
													<div className="text-gray-300 text-[11px] mb-0.5">
														{file.file_summary}
													</div>
												)}
												<div className="text-gray-500 text-[10px]">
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
