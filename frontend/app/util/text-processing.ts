export interface TokenizedDocument {
	tokens: string[]
	originalText: string
}

export class TextProcessor {
	private static readonly STOP_WORDS = new Set([
		'the',
		'a',
		'an',
		'and',
		'or',
		'but',
		'in',
		'on',
		'at',
		'to',
		'for',
		'of',
		'with',
		'by',
		'from',
		'up',
		'about',
		'into',
		'through',
		'during',
		'before',
		'after',
		'above',
		'below',
		'between',
		'among',
		'is',
		'are',
		'was',
		'were',
		'be',
		'been',
		'being',
		'have',
		'has',
		'had',
		'do',
		'does',
		'did',
		'will',
		'would',
		'could',
		'should',
		'may',
		'might',
		'must',
		'can',
		'this',
		'that',
		'these',
		'those',
	])

	static tokenize(text: string): string[] {
		if (!text) return []

		return text
			.toLowerCase()
			.replace(/[^\w\s]/g, ' ')
			.split(/\s+/)
			.filter(
				token =>
					token.length > 1 &&
					!this.STOP_WORDS.has(token) &&
					!/^\d+$/.test(token)
			)
	}

	static processDocument(text: string): TokenizedDocument {
		const tokens = this.tokenize(text)
		return {
			tokens,
			originalText: text,
		}
	}

	static getTermFrequency(tokens: string[]): Map<string, number> {
		const termFreq = new Map<string, number>()

		for (const token of tokens) {
			termFreq.set(token, (termFreq.get(token) || 0) + 1)
		}

		return termFreq
	}

	static highlightMatches(text: string, searchTerms: string[]): string {
		if (!text || !searchTerms.length) return text

		let highlightedText = text
		const regex = new RegExp(`\\b(${searchTerms.join('|')})\\b`, 'gi')

		highlightedText = highlightedText.replace(
			regex,
			'<mark class="bg-yellow-300 text-black">$1</mark>'
		)

		return highlightedText
	}
}
