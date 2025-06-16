'use client'

import { useState } from 'react'
import { FolderMoveSuggestion } from '../services/api'

interface SuggestionItemProps {
	suggestion: FolderMoveSuggestion
	onAction: (
		suggestionId: string,
		action: 'accept' | 'decline' | 'edit',
		customDestination?: string
	) => void
	disabled?: boolean
}

export default function SuggestionItem({
	suggestion,
	onAction,
	disabled = false,
}: SuggestionItemProps) {
	const [isEditing, setIsEditing] = useState(false)
	const [customDestination, setCustomDestination] = useState(
		suggestion.suggestedDirectory
	)
	const [showFiles, setShowFiles] = useState(false)

	const handleAccept = () => {
		if (isEditing) {
			onAction(suggestion.id, 'edit', customDestination)
			setIsEditing(false)
		} else {
			onAction(suggestion.id, 'accept')
		}
	}

	const handleDecline = () => {
		onAction(suggestion.id, 'decline')
	}

	const handleEdit = () => {
		setIsEditing(true)
	}

	const handleCancelEdit = () => {
		setIsEditing(false)
		setCustomDestination(suggestion.suggestedDirectory)
	}

	return (
		<div className="bg-gray-700 rounded-lg p-3 border border-gray-600">
			{/* Header */}
			<div className="flex items-center justify-between mb-2">
				<div className="flex items-center gap-2">
					<span className="text-yellow text-lg">📂</span>
					<span className="text-white font-medium text-sm">
						{suggestion.files.length} files
					</span>
				</div>
				<button
					onClick={() => setShowFiles(!showFiles)}
					className="text-xs text-cyan hover:text-white transition-colors"
				>
					{showFiles ? 'Hide' : 'Show'} files
				</button>
			</div>

			{/* Destination */}
			<div className="mb-3">
				{isEditing ? (
					<div>
						<label className="block text-xs text-gray-400 mb-1">
							Destination folder:
						</label>
						<input
							type="text"
							value={customDestination}
							onChange={e => setCustomDestination(e.target.value)}
							className="w-full px-2 py-1 text-xs bg-gray-800 border border-gray-500 rounded text-white focus:border-cyan focus:outline-none"
							disabled={disabled}
						/>
					</div>
				) : (
					<div>
						<div className="text-xs text-gray-400 mb-1">Move to:</div>
						<div className="text-sm text-cyan font-mono break-all">
							{suggestion.suggestedDirectory}
						</div>
					</div>
				)}
			</div>

			{/* Reason */}
			<div className="mb-3">
				<div className="text-xs text-gray-300">{suggestion.reason}</div>
			</div>

			{/* File list */}
			{showFiles && (
				<div className="mb-3 p-2 bg-gray-800 rounded border border-gray-600">
					<div className="text-xs text-gray-400 mb-2">Files to move:</div>
					<div className="space-y-1 max-h-32 overflow-y-auto">
						{suggestion.files.map(file => (
							<div key={file.id} className="text-xs text-white font-mono">
								📄 {file.file_name}
							</div>
						))}
					</div>
				</div>
			)}

			{/* Actions */}
			<div className="flex gap-2">
				{isEditing ? (
					<>
						<button
							onClick={handleAccept}
							disabled={disabled || !customDestination.trim()}
							className="flex-1 px-3 py-1.5 text-xs font-medium text-black bg-green rounded hover:bg-green/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
						>
							Apply
						</button>
						<button
							onClick={handleCancelEdit}
							disabled={disabled}
							className="flex-1 px-3 py-1.5 text-xs font-medium text-white bg-gray-600 rounded hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
						>
							Cancel
						</button>
					</>
				) : (
					<>
						<button
							onClick={handleAccept}
							disabled={disabled}
							className="flex-1 px-3 py-1.5 text-xs font-medium text-black bg-green rounded hover:bg-green/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
						>
							Accept
						</button>
						<button
							onClick={handleEdit}
							disabled={disabled}
							className="px-3 py-1.5 text-xs font-medium text-white bg-orange rounded hover:bg-orange/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
						>
							Edit
						</button>
						<button
							onClick={handleDecline}
							disabled={disabled}
							className="px-3 py-1.5 text-xs font-medium text-white bg-red rounded hover:bg-red/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
						>
							Decline
						</button>
					</>
				)}
			</div>
		</div>
	)
}
