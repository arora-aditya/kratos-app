import type { Meta, StoryObj } from '@storybook/react'
import { expect, within } from '@storybook/test'
import FileTree from '../frontend/app/components/FileTree'
import { FileData, FolderData } from '../frontend/app/services/api'
import { SearchResult, BM25SearchEngine } from '../frontend/app/services/bm25-search'

const meta: Meta<typeof FileTree> = {
	title: 'Components/FileTree',
	component: FileTree,
	parameters: {
		layout: 'centered',
	},
	tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

// Mock data
const mockFiles: FileData[] = [
	{
		id: 1,
		folder_id: 1,
		file_name: 'project-proposal.pdf',
		file_hash: 'hash1',
		file_summary: 'A comprehensive project proposal for the new mobile application development. Includes technical specifications, timeline, and budget analysis.',
		directory: '/documents/projects',
	},
	{
		id: 2,
		folder_id: 1,
		file_name: 'meeting-notes.txt',
		file_hash: 'hash2',
		file_summary: 'Weekly team meeting notes discussing project progress, blockers, and next steps for the development team.',
		directory: '/documents/meetings',
	},
	{
		id: 3,
		folder_id: 2,
		file_name: 'technical-documentation.md',
		file_hash: 'hash3',
		file_summary: 'Detailed technical documentation covering API endpoints, database schema, and system architecture for the web application.',
		directory: '/documents/technical',
	},
]

const mockFolders: FolderData[] = [
	{
		id: 1,
		folder_name: 'Projects',
		folder_path: '/documents/projects',
		file_count: 2,
	},
	{
		id: 2,
		folder_name: 'Technical',
		folder_path: '/documents/technical',
		file_count: 1,
	},
]

const createSearchResults = (query: string): SearchResult[] => {
	const engine = new BM25SearchEngine()
	engine.setFileData(mockFiles)
	return engine.search(query)
}

export const RegularFileTree: Story = {
	args: {
		watchedDir: '/documents',
		isSearchMode: false,
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Should show regular file tree header
		const header = canvas.getByText(/📁.*documents/)
		await expect(header).toBeInTheDocument()
		
		// Should show refresh button
		const refreshButton = canvas.getByText('Refresh')
		await expect(refreshButton).toBeInTheDocument()
		
		// Should show "No folders found" message since we don't have actual folder data
		const noFoldersMessage = canvas.getByText('No folders found in backend')
		await expect(noFoldersMessage).toBeInTheDocument()
	},
}

export const SearchModeWithResults: Story = {
	args: {
		watchedDir: '/documents',
		isSearchMode: true,
		searchQuery: 'project',
		searchResults: createSearchResults('project'),
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Should show search results header
		const searchHeader = canvas.getByText('🔍 Search Results')
		await expect(searchHeader).toBeInTheDocument()
		
		// Should show results count
		const resultsCount = canvas.getByText(/results found/)
		await expect(resultsCount).toBeInTheDocument()
		
		// Should show search result files
		const projectFile = canvas.getByText('project-proposal.pdf')
		await expect(projectFile).toBeInTheDocument()
		
		// Should show BM25 scores
		const scoreElements = canvas.getAllByText(/Score:/)
		await expect(scoreElements.length).toBeGreaterThan(0)
		
		// Should show matched field badges
		const fieldBadges = canvas.getAllByText(/Name|Summary/)
		await expect(fieldBadges.length).toBeGreaterThan(0)
	},
}

export const SearchModeNoResults: Story = {
	args: {
		watchedDir: '/documents',
		isSearchMode: true,
		searchQuery: 'nonexistent',
		searchResults: [],
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Should show search results header
		const searchHeader = canvas.getByText('🔍 Search Results')
		await expect(searchHeader).toBeInTheDocument()
		
		// Should show no results message
		const noResultsMessage = canvas.getByText('No files match your search')
		await expect(noResultsMessage).toBeInTheDocument()
		
		// Should show 0 results found
		const zeroResults = canvas.getByText('0 results found')
		await expect(zeroResults).toBeInTheDocument()
	},
}

export const SearchModeEmptyQuery: Story = {
	args: {
		watchedDir: '/documents',
		isSearchMode: true,
		searchQuery: '',
		searchResults: [],
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Should show search results header
		const searchHeader = canvas.getByText('🔍 Search Results')
		await expect(searchHeader).toBeInTheDocument()
		
		// Should show empty query message
		const emptyQueryMessage = canvas.getByText('Enter a search query to find files')
		await expect(emptyQueryMessage).toBeInTheDocument()
	},
}

export const SearchResultsWithHighlighting: Story = {
	args: {
		watchedDir: '/documents',
		isSearchMode: true,
		searchQuery: 'technical documentation',
		searchResults: createSearchResults('technical documentation'),
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Should show files with highlighted summaries
		const technicalFile = canvas.getByText('technical-documentation.md')
		await expect(technicalFile).toBeInTheDocument()
		
		// Should have highlighted text in summaries (marked with <mark> tags)
		const fileContainer = technicalFile.closest('.p-3')
		await expect(fileContainer).toBeInTheDocument()
		
		// Should show matched field badges indicating both name and summary matches
		const nameBadge = canvas.getByText('Name')
		const summaryBadge = canvas.getByText('Summary')
		await expect(nameBadge).toBeInTheDocument()
		await expect(summaryBadge).toBeInTheDocument()
	},
}

export const SearchResultsScoring: Story = {
	args: {
		watchedDir: '/documents',
		isSearchMode: true,
		searchQuery: 'project development',
		searchResults: createSearchResults('project development'),
	},
	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement)
		
		// Should show multiple results
		await expect(args.searchResults!.length).toBeGreaterThan(0)
		
		// Should show BM25 scores for each result
		const scoreElements = canvas.getAllByText(/Score: \d+\.\d+/)
		await expect(scoreElements.length).toBe(args.searchResults!.length)
		
		// Verify results are sorted by score (highest first)
		const results = args.searchResults!
		for (let i = 0; i < results.length - 1; i++) {
			await expect(results[i].score).toBeGreaterThanOrEqual(results[i + 1].score)
		}
		
		// Should show file directories
		const directoryElements = canvas.getAllByText(/\/documents\//)
		await expect(directoryElements.length).toBeGreaterThan(0)
		
		// Should show folder IDs
		const folderIdElements = canvas.getAllByText(/Folder ID:/)
		await expect(folderIdElements.length).toBe(args.searchResults!.length)
	},
}

export const NoWatchedDirectory: Story = {
	args: {
		watchedDir: null,
		isSearchMode: false,
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Should show no directory selected message
		const noDirectoryMessage = canvas.getByText('No directory selected')
		await expect(noDirectoryMessage).toBeInTheDocument()
		
		// Should have proper styling for the message
		const messageContainer = noDirectoryMessage.closest('.text-gray-500')
		await expect(messageContainer).toHaveClass('text-center', 'py-10', 'px-5', 'bg-gray-800', 'rounded-lg', 'my-5')
	},
}

export const SearchResultsLayout: Story = {
	args: {
		watchedDir: '/documents',
		isSearchMode: true,
		searchQuery: 'application',
		searchResults: createSearchResults('application'),
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Should have proper layout structure
		const container = canvas.getByText('🔍 Search Results').closest('.bg-gray-800')
		await expect(container).toHaveClass('rounded-lg', 'p-4', 'my-5', 'max-h-[600px]', 'overflow-y-auto')
		
		// Each result should have proper styling
		const resultItems = container?.querySelectorAll('.p-3.bg-gray-900.rounded-lg.border.border-gray-700')
		await expect(resultItems!.length).toBeGreaterThan(0)
		
		// Should have scrollable container for many results
		await expect(container).toHaveClass('overflow-y-auto')
	},
}