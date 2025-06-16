import type { Meta, StoryObj } from '@storybook/react'
import { expect, fn, userEvent, waitFor, within } from '@storybook/test'
import SearchBar from '../frontend/app/components/SearchBar'

const meta: Meta<typeof SearchBar> = {
	title: 'Components/SearchBar',
	component: SearchBar,
	parameters: {
		layout: 'centered',
	},
	tags: ['autodocs'],
	argTypes: {
		debounceMs: {
			control: { type: 'number', min: 0, max: 1000, step: 50 },
		},
		placeholder: {
			control: 'text',
		},
	},
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
	args: {
		onSearch: fn(),
		placeholder: 'Search files by name or summary...',
		debounceMs: 300,
	},
	play: async ({ args, canvasElement }) => {
		const canvas = within(canvasElement)
		const searchInput = canvas.getByPlaceholderText('Search files by name or summary...')
		
		// Test that input exists and has correct placeholder
		await expect(searchInput).toBeInTheDocument()
		await expect(searchInput).toHaveAttribute('placeholder', 'Search files by name or summary...')
		
		// Test that search icon is visible initially
		const searchIcon = canvas.getByRole('textbox').parentElement?.querySelector('svg')
		await expect(searchIcon).toBeInTheDocument()
		
		// Test typing triggers loading state
		await userEvent.type(searchInput, 'test query')
		
		// Should show loading spinner while typing
		const loadingSpinner = canvas.getByRole('textbox').parentElement?.querySelector('.animate-spin')
		await expect(loadingSpinner).toBeInTheDocument()
		
		// Wait for debounce to complete and verify onSearch was called
		await waitFor(() => {
			expect(args.onSearch).toHaveBeenCalledWith('test query')
		}, { timeout: 1000 })
		
		// Test clear button appears when there's text
		const clearButton = canvas.getByRole('button')
		await expect(clearButton).toBeInTheDocument()
		
		// Test clear functionality
		await userEvent.click(clearButton)
		await expect(searchInput).toHaveValue('')
		await expect(args.onSearch).toHaveBeenCalledWith('')
	},
}

export const WithCustomPlaceholder: Story = {
	args: {
		onSearch: fn(),
		placeholder: 'Find your documents...',
		debounceMs: 300,
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		const searchInput = canvas.getByPlaceholderText('Find your documents...')
		await expect(searchInput).toBeInTheDocument()
	},
}

export const FastDebounce: Story = {
	args: {
		onSearch: fn(),
		placeholder: 'Fast search (50ms debounce)',
		debounceMs: 50,
	},
	play: async ({ args, canvasElement }) => {
		const canvas = within(canvasElement)
		const searchInput = canvas.getByPlaceholderText('Fast search (50ms debounce)')
		
		await userEvent.type(searchInput, 'fast')
		
		// Should call onSearch quickly with fast debounce
		await waitFor(() => {
			expect(args.onSearch).toHaveBeenCalledWith('fast')
		}, { timeout: 200 })
	},
}

export const SlowDebounce: Story = {
	args: {
		onSearch: fn(),
		placeholder: 'Slow search (800ms debounce)',
		debounceMs: 800,
	},
	play: async ({ args, canvasElement }) => {
		const canvas = within(canvasElement)
		const searchInput = canvas.getByPlaceholderText('Slow search (800ms debounce)')
		
		await userEvent.type(searchInput, 'slow')
		
		// Should not call onSearch immediately
		await expect(args.onSearch).not.toHaveBeenCalled()
		
		// But should call it after debounce period
		await waitFor(() => {
			expect(args.onSearch).toHaveBeenCalledWith('slow')
		}, { timeout: 1200 })
	},
}

export const SearchQueryDisplay: Story = {
	args: {
		onSearch: fn(),
		placeholder: 'Type to see query display...',
		debounceMs: 100,
	},
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement)
		const searchInput = canvas.getByPlaceholderText('Type to see query display...')
		
		await userEvent.type(searchInput, 'search query')
		
		// Should show the search query display
		await waitFor(() => {
			const queryDisplay = canvas.getByText(/Searching for:/)
			expect(queryDisplay).toBeInTheDocument()
			expect(queryDisplay).toHaveTextContent('search query')
		})
	},
}

export const EmptyState: Story = {
	args: {
		onSearch: fn(),
		placeholder: 'Empty search test...',
		debounceMs: 100,
	},
	play: async ({ args, canvasElement }) => {
		const canvas = within(canvasElement)
		const searchInput = canvas.getByPlaceholderText('Empty search test...')
		
		// Type and then clear
		await userEvent.type(searchInput, 'test')
		await userEvent.clear(searchInput)
		
		// Should call onSearch with empty string
		await waitFor(() => {
			expect(args.onSearch).toHaveBeenCalledWith('')
		})
		
		// Clear button should not be visible
		const clearButtons = canvas.queryAllByRole('button')
		await expect(clearButtons).toHaveLength(0)
	},
}