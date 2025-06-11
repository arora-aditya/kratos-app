export async function generateFileHash(filePath: string): Promise<string> {
	if (typeof window !== 'undefined' && window.BloopAPI) {
		return await window.BloopAPI.generateFileHash(filePath)
	} else {
		throw new Error('Electron API not available for file hash generation')
	}
}

export function generateFileHashFromBuffer(buffer: Buffer): string {
	// For browser environments, we'd need a different approach
	// This function is for Buffer objects which are typically used in Node.js
	if (typeof window === 'undefined') {
		const crypto = require('crypto')
		return crypto.createHash('md5').update(buffer).digest('hex')
	} else {
		throw new Error(
			'Buffer hash generation not supported in browser environment'
		)
	}
}
