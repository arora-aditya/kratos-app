'use client'

import { useState, useEffect, useCallback } from 'react'

interface SearchBarProps {
	onSearch: (query: string) => void
	placeholder?: string
	debounceMs?: number
}

export default function SearchBar({
	onSearch,
	placeholder = 'Search files by name or summary...',
	debounceMs = 300,
}: SearchBarProps) {
	const [query, setQuery] = useState('')
	const [isTyping, setIsTyping] = useState(false)

	const debouncedSearch = useCallback(() => {
		const timeoutId = setTimeout(() => {
			onSearch(query)
			setIsTyping(false)
		}, debounceMs)

		return () => clearTimeout(timeoutId)
	}, [query, onSearch, debounceMs])

	useEffect(() => {
		setIsTyping(true)
		const cleanup = debouncedSearch()
		return cleanup
	}, [debouncedSearch])

	const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		setQuery(e.target.value)
	}

	const clearSearch = () => {
		setQuery('')
		onSearch('')
		setIsTyping(false)
	}

	return (
		<div className="relative w-full max-w-md mx-auto mb-4">
			<div className="relative">
				<input
					type="text"
					value={query}
					onChange={handleInputChange}
					placeholder={placeholder}
					className="w-full px-4 py-2 pl-10 pr-10 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-cyan focus:ring-1 focus:ring-cyan"
				/>

				<div className="absolute left-3 top-1/2 transform -translate-y-1/2">
					{isTyping ? (
						<div className="w-4 h-4 border-2 border-cyan border-t-transparent rounded-full animate-spin"></div>
					) : (
						<svg
							className="w-4 h-4 text-gray-400"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={2}
								d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
							/>
						</svg>
					)}
				</div>

				{query && (
					<button
						onClick={clearSearch}
						className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
					>
						<svg
							className="w-4 h-4"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={2}
								d="M6 18L18 6M6 6l12 12"
							/>
						</svg>
					</button>
				)}
			</div>

			{query && (
				<div className="absolute top-full left-0 right-0 mt-1 text-xs text-gray-400 bg-gray-800 px-3 py-1 rounded border border-gray-600">
					Searching for:{' '}
					<span className="text-cyan font-medium">&quot;{query}&quot;</span>
				</div>
			)}
		</div>
	)
}
