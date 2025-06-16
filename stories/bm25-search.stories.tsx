import type { Meta, StoryObj } from '@storybook/react'
import { expect } from '@storybook/test'
import { BM25SearchEngine } from '../frontend/app/services/bm25-search'
import { FileData } from '../frontend/app/services/api'

// Mock component to display search results
const SearchEngineDemo = ({ engine, query }: { engine: BM25SearchEngine; query: string }) => {
	const results = engine.search(query)
	const stats = engine.getIndexStats()
	
	return (
		<div className="p-4 bg-gray-900 text-white rounded-lg max-w-2xl">
			<h2 className="text-xl font-bold mb-4">BM25 Search Engine Demo</h2>
			
			<div className="mb-4 p-3 bg-gray-800 rounded">
				<h3 className="font-semibold mb-2">Index Stats:</h3>
				<p>Total Documents: {stats.totalDocuments}</p>
				<p>Average Doc Length: {stats.averageDocLength.toFixed(2)}</p>
				<p>Vocabulary Size: {stats.vocabularySize}</p>
			</div>
			
			<div className="mb-4 p-3 bg-gray-800 rounded">
				<h3 className="font-semibold mb-2">Query: &quot;{query}&quot;</h3>
				<p>Results Found: {results.length}</p>
			</div>
			
			<div className="space-y-2">
				{results.map((result, index) => (
					<div key={result.file.id} className="p-3 bg-gray-700 rounded">
						<div className="flex items-center justify-between mb-1">
							<span className="font-medium">{result.file.file_name}</span>
							<span className="text-cyan text-sm">Score: {result.score.toFixed(2)}</span>
						</div>
						<p className="text-gray-300 text-sm">{result.file.file_summary}</p>
						<div className="text-xs text-gray-400 mt-1">
							Matched Fields: {result.matchedFields.join(', ')}
						</div>
					</div>
				))}
			</div>
		</div>
	)
}

const meta: Meta<typeof SearchEngineDemo> = {
	title: 'Services/BM25SearchEngine',
	component: SearchEngineDemo,
	parameters: {
		layout: 'centered',
	},
	tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof meta>

// Sample test data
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
	{
		id: 4,
		folder_id: 2,
		file_name: 'user-manual.docx',
		file_hash: 'hash4',
		file_summary: 'User manual with step-by-step instructions for end users. Covers all features and troubleshooting common issues.',
		directory: '/documents/manuals',
	},
	{
		id: 5,
		folder_id: 3,
		file_name: 'budget-analysis.xlsx',
		file_hash: 'hash5',
		file_summary: 'Financial budget analysis for Q4 including revenue projections, cost breakdown, and ROI calculations for various projects.',
		directory: '/documents/finance',
	},
]

const createEngineWithData = () => {
	const engine = new BM25SearchEngine()
	engine.setFileData(mockFiles)
	return engine
}

export const ProjectSearch: Story = {
	args: {
		engine: createEngineWithData(),
		query: 'project',
	},
	play: async ({ args }) => {
		const results = args.engine.search(args.query)
		
		// Should find files containing "project"
		await expect(results.length).toBeGreaterThan(0)
		
		// Should rank project-proposal.pdf highly (appears in filename and summary)
		const topResult = results[0]
		await expect(topResult.file.file_name).toContain('project')
		await expect(topResult.score).toBeGreaterThan(0)
		
		// Should have matched fields
		await expect(topResult.matchedFields).toContain('fileName')
		await expect(topResult.matchedFields).toContain('summary')
	},
}

export const TechnicalSearch: Story = {
	args: {
		engine: createEngineWithData(),
		query: 'technical documentation',
	},
	play: async ({ args }) => {
		const results = args.engine.search(args.query)
		
		await expect(results.length).toBeGreaterThan(0)
		
		// Should find technical-documentation.md as top result
		const topResult = results[0]
		await expect(topResult.file.file_name).toBe('technical-documentation.md')
		await expect(topResult.score).toBeGreaterThan(0)
		
		// Should match both filename and summary
		await expect(topResult.matchedFields).toContain('fileName')
		await expect(topResult.matchedFields).toContain('summary')
	},
}

export const BudgetSearch: Story = {
	args: {
		engine: createEngineWithData(),
		query: 'budget financial',
	},
	play: async ({ args }) => {
		const results = args.engine.search(args.query)
		
		await expect(results.length).toBeGreaterThan(0)
		
		// Should find budget-analysis.xlsx
		const budgetResult = results.find(r => r.file.file_name.includes('budget'))
		await expect(budgetResult).toBeDefined()
		await expect(budgetResult!.score).toBeGreaterThan(0)
	},
}

export const EmptyQuery: Story = {
	args: {
		engine: createEngineWithData(),
		query: '',
	},
	play: async ({ args }) => {
		const results = args.engine.search(args.query)
		
		// Empty query should return no results
		await expect(results.length).toBe(0)
	},
}

export const NoMatchQuery: Story = {
	args: {
		engine: createEngineWithData(),
		query: 'nonexistent query xyz',
	},
	play: async ({ args }) => {
		const results = args.engine.search(args.query)
		
		// No matching terms should return no results
		await expect(results.length).toBe(0)
	},
}

export const IndexStats: Story = {
	args: {
		engine: createEngineWithData(),
		query: 'development',
	},
	play: async ({ args }) => {
		const stats = args.engine.getIndexStats()
		
		// Should have correct stats for our test data
		await expect(stats.totalDocuments).toBe(5)
		await expect(stats.averageDocLength).toBeGreaterThan(0)
		await expect(stats.vocabularySize).toBeGreaterThan(0)
		
		// Vocabulary size should be reasonable for our content
		await expect(stats.vocabularySize).toBeGreaterThan(10)
		await expect(stats.vocabularySize).toBeLessThan(100)
	},
}

export const ScoreRanking: Story = {
	args: {
		engine: createEngineWithData(),
		query: 'application',
	},
	play: async ({ args }) => {
		const results = args.engine.search(args.query)
		
		await expect(results.length).toBeGreaterThan(0)
		
		// Results should be sorted by score (descending)
		for (let i = 0; i < results.length - 1; i++) {
			await expect(results[i].score).toBeGreaterThanOrEqual(results[i + 1].score)
		}
		
		// All scores should be positive
		results.forEach(async (result) => {
			await expect(result.score).toBeGreaterThan(0)
		})
	},
}

export const HighlightedResults: Story = {
	args: {
		engine: createEngineWithData(),
		query: 'project development',
	},
	play: async ({ args }) => {
		const results = args.engine.search(args.query)
		
		await expect(results.length).toBeGreaterThan(0)
		
		// Should have highlighted summaries
		const highlightedResults = results.filter(r => r.highlightedSummary && r.highlightedSummary.includes('<mark'))
		await expect(highlightedResults.length).toBeGreaterThan(0)
		
		// Highlighted text should contain search terms
		highlightedResults.forEach(async (result) => {
			const highlighted = result.highlightedSummary!
			await expect(highlighted).toMatch(/<mark[^>]*>.*<\/mark>/)
		})
	},
}