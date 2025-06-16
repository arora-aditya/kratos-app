'use client'

import { useState, useEffect, useCallback } from 'react'
import { FileData } from '../services/api'
import { searchEngine, SearchResult } from '../services/bm25-search'

export interface UseSearchReturn {
	searchQuery: string
	searchResults: SearchResult[]
	isSearching: boolean
	hasSearchQuery: boolean
	performSearch: (query: string) => void
	clearSearch: () => void
	initializeSearch: (files: FileData[]) => void
}

export function useSearch(): UseSearchReturn {
	const [searchQuery, setSearchQuery] = useState('')
	const [searchResults, setSearchResults] = useState<SearchResult[]>([])
	const [isSearching, setIsSearching] = useState(false)
	const [isInitialized, setIsInitialized] = useState(false)

	const initializeSearch = useCallback((files: FileData[]) => {
		if (files.length > 0) {
			searchEngine.setFileData(files)
			setIsInitialized(true)
		}
	}, [])

	const performSearch = useCallback(
		(query: string) => {
			setSearchQuery(query)

			if (!isInitialized) {
				setSearchResults([])
				return
			}

			setIsSearching(true)

			try {
				if (query.trim()) {
					const results = searchEngine.search(query, 50)
					setSearchResults(results)
				} else {
					setSearchResults([])
				}
			} catch (error) {
				console.error('Search error:', error)
				setSearchResults([])
			} finally {
				setIsSearching(false)
			}
		},
		[isInitialized]
	)

	const clearSearch = useCallback(() => {
		setSearchQuery('')
		setSearchResults([])
		setIsSearching(false)
	}, [])

	useEffect(() => {
		if (!searchQuery.trim()) {
			setSearchResults([])
			setIsSearching(false)
		}
	}, [searchQuery])

	return {
		searchQuery,
		searchResults,
		isSearching,
		hasSearchQuery: searchQuery.trim().length > 0,
		performSearch,
		clearSearch,
		initializeSearch,
	}
}
