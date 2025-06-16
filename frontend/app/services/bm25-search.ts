import { FileData } from './api'
import { TextProcessor, TokenizedDocument } from '../util/text-processing'

export interface SearchResult {
	file: FileData
	score: number
	matchedFields: string[]
	highlightedSummary?: string
}

export interface DocumentIndex {
	id: number
	tokens: string[]
	termFreq: Map<string, number>
	length: number
	fields: {
		fileName: TokenizedDocument
		summary: TokenizedDocument
	}
}

export class BM25SearchEngine {
	private documents: DocumentIndex[] = []
	private documentFreq: Map<string, number> = new Map()
	private averageDocLength = 0
	private totalDocuments = 0

	private readonly k1 = 1.2
	private readonly b = 0.75

	buildIndex(files: FileData[]): void {
		this.documents = []
		this.documentFreq.clear()
		this.totalDocuments = files.length

		let totalLength = 0

		for (const file of files) {
			const fileName = TextProcessor.processDocument(file.file_name)
			const summary = TextProcessor.processDocument(file.file_summary || '')

			const allTokens = [...fileName.tokens, ...summary.tokens]
			const termFreq = TextProcessor.getTermFrequency(allTokens)

			const docIndex: DocumentIndex = {
				id: file.id,
				tokens: allTokens,
				termFreq,
				length: allTokens.length,
				fields: {
					fileName,
					summary,
				},
			}

			this.documents.push(docIndex)
			totalLength += docIndex.length

			for (const term of termFreq.keys()) {
				this.documentFreq.set(term, (this.documentFreq.get(term) || 0) + 1)
			}
		}

		this.averageDocLength = totalLength / this.totalDocuments
	}

	search(query: string, limit = 10): SearchResult[] {
		if (!query.trim()) return []

		const queryTokens = TextProcessor.tokenize(query)
		if (queryTokens.length === 0) return []

		const scores: SearchResult[] = []

		for (const doc of this.documents) {
			const score = this.calculateBM25Score(queryTokens, doc)

			if (score > 0) {
				const file = this.getFileById(doc.id)
				if (file) {
					const matchedFields = this.getMatchedFields(queryTokens, doc)
					const highlightedSummary = TextProcessor.highlightMatches(
						file.file_summary || '',
						queryTokens
					)

					scores.push({
						file,
						score,
						matchedFields,
						highlightedSummary,
					})
				}
			}
		}

		return scores.sort((a, b) => b.score - a.score).slice(0, limit)
	}

	private calculateBM25Score(
		queryTokens: string[],
		doc: DocumentIndex
	): number {
		let score = 0

		for (const term of queryTokens) {
			const termFreq = doc.termFreq.get(term) || 0
			if (termFreq === 0) continue

			const docFreq = this.documentFreq.get(term) || 0
			const idf = Math.log(
				(this.totalDocuments - docFreq + 0.5) / (docFreq + 0.5)
			)

			const tf =
				(termFreq * (this.k1 + 1)) /
				(termFreq +
					this.k1 *
						(1 - this.b + this.b * (doc.length / this.averageDocLength)))

			score += idf * tf
		}

		return score
	}

	private getMatchedFields(
		queryTokens: string[],
		doc: DocumentIndex
	): string[] {
		const matched: string[] = []

		const fileNameTokens = new Set(doc.fields.fileName.tokens)
		const summaryTokens = new Set(doc.fields.summary.tokens)

		for (const token of queryTokens) {
			if (fileNameTokens.has(token)) {
				if (!matched.includes('fileName')) matched.push('fileName')
			}
			if (summaryTokens.has(token)) {
				if (!matched.includes('summary')) matched.push('summary')
			}
		}

		return matched
	}

	private fileDataCache: FileData[] = []

	setFileData(files: FileData[]): void {
		this.fileDataCache = files
		this.buildIndex(files)
	}

	private getFileById(id: number): FileData | undefined {
		return this.fileDataCache.find(file => file.id === id)
	}

	getIndexStats() {
		return {
			totalDocuments: this.totalDocuments,
			averageDocLength: this.averageDocLength,
			vocabularySize: this.documentFreq.size,
		}
	}
}

export const searchEngine = new BM25SearchEngine()
