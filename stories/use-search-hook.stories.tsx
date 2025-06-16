import type { Meta, StoryObj } from '@storybook/react'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import { useSearch } from '../frontend/app/hooks/useSearch'
import { FileData } from '../frontend/app/services/api'
import { useState } from 'react'

// Demo component to test the useSearch hook
const SearchHookDemo = () => {
	const {
		searchQuery,
		searchResults,
		isSearching,
		hasSearchQuery,
		performSearch,
		clearSearch,
		initializeSearch,
	} = useSearch()

	const [initStatus, setInitStatus] = useState<string>('Not initialized')

	const mockFiles: FileData[] = [
		{
			id: 1,
			folder_id: 1,
			file_name: 'project-proposal.pdf',
			file_hash: 'hash1',
			file_summary: 'A comprehensive project proposal for the new mobile application development.',
			directory: '/documents/projects',
		},
		{
			id: 2,
			folder_id: 1,
			file_name: 'meeting-notes.txt',
			file_hash: 'hash2',
			file_summary: 'Weekly team meeting notes discussing project progress and blockers.',
			directory: '/documents/meetings',
		},
		{
			id: 3,
			folder_id: 2,
			file_name: 'technical-docs.md',
			file_hash: 'hash3',
			file_summary: 'Technical documentation covering API endpoints and system architecture.',
			directory: '/documents/technical',
		},
	]

	const handleInitialize = () => {
		initializeSearch(mockFiles)
		setInitStatus('Initialized with 3 files')
	}

	return (
		<div className="p-6 bg-gray-900 text-white rounded-lg max-w-2xl">
			<h2 className="text-xl font-bold mb-4">useSearch Hook Demo</h2>
			
			<div className="mb-4 p-3 bg-gray-800 rounded">
				<h3 className="font-semibold mb-2">Hook State:</h3>
				<p data-testid="search-query">Query: &quot;{searchQuery}&quot;</p>
				<p data-testid="has-query">Has Query: {hasSearchQuery.toString()}</p>
				<p data-testid="is-searching">Is Searching: {isSearching.toString()}</p>
				<p data-testid="results-count">Results Count: {searchResults.length}</p>
				<p data-testid="init-status">{initStatus}</p>
			</div>

			<div className="mb-4 space-y-2">
				<button
					onClick={handleInitialize}
					className="px-4 py-2 bg-blue-600 rounded mr-2"
					data-testid="init-button"
				>
					Initialize Search
				</button>
				<button
					onClick={() => performSearch('project')}
					className="px-4 py-2 bg-green-600 rounded mr-2"
					data-testid="search-project"
				>
					Search &quot;project&quot;
				</button>
				<button
					onClick={() => performSearch('technical')}
					className="px-4 py-2 bg-purple-600 rounded mr-2"
					data-testid="search-technical"
				>
					Search &quot;technical&quot;
				</button>
				<button
					onClick={clearSearch}
					className="px-4 py-2 bg-red-600 rounded"
					data-testid="clear-search"
				>
					Clear Search
				</button>
			</div>

			<div className="mb-4">
				<input
					type="text"
					placeholder="Custom search..."
					className="w-full px-3 py-2 bg-gray-700 rounded text-white"
					data-testid="custom-search-input"
					onKeyDown={(e) => {
						if (e.key === 'Enter') {
							performSearch((e.target as HTMLInputElement).value)
						}
					}}
				/>
			</div>

			<div className="space-y-2">
				<h3 className="font-semibold">Search Results:</h3>
				{searchResults.length === 0 ? (
					<p className="text-gray-400" data-testid="no-results">No results found</p>
				) : (
					searchResults.map((result) => (
						<div key={result.file.id} className="p-2 bg-gray-700 rounded" data-testid="search-result">
							<div className="flex items-center justify-between">
								<span className="font-medium">{result.file.file_name}</span>
								<span className="text-cyan text-sm">Score: {result.score.toFixed(2)}</span>
							</div>
							<p className="text-gray-300 text-sm">{result.file.file_summary}</p>
							<div className="text-xs text-gray-400">
								Matched: {result.matchedFields.join(', ')}
							</div>
						</div>
					))
				)}
			</div>
		</div>
	)
}

const meta: Meta<typeof SearchHookDemo> = {
	title: 'Hooks/useSearch',
	component: SearchHookDemo,
	parameters: {
		layout: 'centered',
	},
	tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

export const InitialState: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Should start with empty state
		await expect(canvas.getByTestId('search-query')).toHaveTextContent('Query: ""')
		await expect(canvas.getByTestId('has-query')).toHaveTextContent('Has Query: false')
		await expect(canvas.getByTestId('is-searching')).toHaveTextContent('Is Searching: false')
		await expect(canvas.getByTestId('results-count')).toHaveTextContent('Results Count: 0')
		await expect(canvas.getByTestId('init-status')).toHaveTextContent('Not initialized')
		await expect(canvas.getByTestId('no-results')).toHaveTextContent('No results found')
	},
}

export const InitializeSearch: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Initialize the search
		const initButton = canvas.getByTestId('init-button')
		await userEvent.click(initButton)
		
		// Should show initialized status
		await expect(canvas.getByTestId('init-status')).toHaveTextContent('Initialized with 3 files')
	},
}

export const SearchProject: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Initialize first
		await userEvent.click(canvas.getByTestId('init-button'))
		
		// Search for "project"
		await userEvent.click(canvas.getByTestId('search-project'))
		
		// Should update hook state
		await expect(canvas.getByTestId('search-query')).toHaveTextContent('Query: "project"')
		await expect(canvas.getByTestId('has-query')).toHaveTextContent('Has Query: true')
		
		// Should find results
		await waitFor(() => {
			const resultsCount = canvas.getByTestId('results-count')
			expect(resultsCount).not.toHaveTextContent('Results Count: 0')
		})
		
		// Should show search results
		const searchResults = canvas.getAllByTestId('search-result')
		await expect(searchResults.length).toBeGreaterThan(0)
		
		// Should find project-related files
		const projectFile = canvas.getByText('project-proposal.pdf')
		await expect(projectFile).toBeInTheDocument()
	},
}

export const SearchTechnical: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Initialize and search
		await userEvent.click(canvas.getByTestId('init-button'))
		await userEvent.click(canvas.getByTestId('search-technical'))
		
		// Should find technical documentation
		await waitFor(() => {
			const technicalFile = canvas.queryByText('technical-docs.md')
			expect(technicalFile).toBeInTheDocument()
		})
		
		// Should show query state
		await expect(canvas.getByTestId('search-query')).toHaveTextContent('Query: "technical"')
		await expect(canvas.getByTestId('has-query')).toHaveTextContent('Has Query: true')
	},
}

export const ClearSearch: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Initialize and search first
		await userEvent.click(canvas.getByTestId('init-button'))
		await userEvent.click(canvas.getByTestId('search-project'))
		
		// Verify we have results
		await waitFor(() => {
			const resultsCount = canvas.getByTestId('results-count')
			expect(resultsCount).not.toHaveTextContent('Results Count: 0')
		})
		
		// Clear search
		await userEvent.click(canvas.getByTestId('clear-search'))
		
		// Should reset to initial state
		await expect(canvas.getByTestId('search-query')).toHaveTextContent('Query: ""')
		await expect(canvas.getByTestId('has-query')).toHaveTextContent('Has Query: false')
		await expect(canvas.getByTestId('is-searching')).toHaveTextContent('Is Searching: false')
		await expect(canvas.getByTestId('results-count')).toHaveTextContent('Results Count: 0')
		await expect(canvas.getByTestId('no-results')).toHaveTextContent('No results found')
	},
}

export const CustomSearch: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Initialize first
		await userEvent.click(canvas.getByTestId('init-button'))
		
		// Type custom search
		const customInput = canvas.getByTestId('custom-search-input')
		await userEvent.type(customInput, 'meeting notes')
		await userEvent.keyboard('{Enter}')
		
		// Should update search query
		await expect(canvas.getByTestId('search-query')).toHaveTextContent('Query: "meeting notes"')
		await expect(canvas.getByTestId('has-query')).toHaveTextContent('Has Query: true')
		
		// Should find meeting notes file
		await waitFor(() => {
			const meetingFile = canvas.queryByText('meeting-notes.txt')
			expect(meetingFile).toBeInTheDocument()
		})
	},
}

export const NoResults: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Initialize first
		await userEvent.click(canvas.getByTestId('init-button'))
		
		// Search for something that doesn't exist
		const customInput = canvas.getByTestId('custom-search-input')
		await userEvent.type(customInput, 'nonexistent query xyz')
		await userEvent.keyboard('{Enter}')
		
		// Should show no results
		await expect(canvas.getByTestId('search-query')).toHaveTextContent('Query: "nonexistent query xyz"')
		await expect(canvas.getByTestId('has-query')).toHaveTextContent('Has Query: true')
		await expect(canvas.getByTestId('results-count')).toHaveTextContent('Results Count: 0')
		await expect(canvas.getByTestId('no-results')).toHaveTextContent('No results found')
	},
}

export const SearchWithoutInitialization: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		
		// Try to search without initializing
		await userEvent.click(canvas.getByTestId('search-project'))
		
		// Should update query but show no results
		await expect(canvas.getByTestId('search-query')).toHaveTextContent('Query: "project"')
		await expect(canvas.getByTestId('has-query')).toHaveTextContent('Has Query: true')
		await expect(canvas.getByTestId('results-count')).toHaveTextContent('Results Count: 0')
		await expect(canvas.getByTestId('init-status')).toHaveTextContent('Not initialized')
	},
}