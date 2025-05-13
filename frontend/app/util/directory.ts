// given event and file path, keep track of the directory structure

class Node {
	is_file: boolean
	children: Map<string, Node>
	constructor(is_file: boolean = false) {
		this.is_file = is_file
		this.children = new Map()
	}
	toString(depth: number = 0): string {
		const prefix =
			depth === 0 ? '' : '│   '.repeat(Math.max(0, depth - 1)) + '├── '

		return Array.from(this.children.entries())
			.map(([key, value]) => {
				const indicator = value.is_file ? '📄 ' : '📁 '
				const line = prefix + indicator + key
				const childrenStr =
					value.children.size > 0 ? '\n' + value.toString(depth + 1) : ''
				return line + childrenStr
			})
			.join('\n')
	}
}

export const directory = {
	watchedDir: '',
	structure: new Node(),
}

const deleteBranchFromRoot = (
	rootNode: Node,
	pathParts: string[],
	isFile: boolean = false
) => {
	if (pathParts.length === 0) return
	const node = rootNode.children.get(pathParts[0])
	if (!node) return
	deleteBranchFromRoot(node, pathParts.slice(1), isFile)
	if (pathParts.length === 1) {
		rootNode.children.delete(pathParts[0])
	}
}

const getParentNodeOfFilePath = (rootNode: Node, pathParts: string[]) => {
	let currentNode = directory.structure

	// Traverse to the parent directory
	for (let i = 0; i < pathParts.length - 1; i++) {
		const part = pathParts[i]
		if (!currentNode.children.has(part)) {
			currentNode.children.set(part, new Node())
		}
		currentNode = currentNode.children.get(part)!
	}
	return currentNode
}

export const updateDirectory = (event: string, filePath: string) => {
	const pathParts = filePath.split('/').filter(part => part !== '')

	const lastPart = pathParts[pathParts.length - 1]

	let parentNode = directory.structure

	switch (event) {
		case 'add':
			parentNode = getParentNodeOfFilePath(directory.structure, pathParts)
			// Add a file
			if (!parentNode.children.has(lastPart)) {
				const fileNode = new Node()
				fileNode.is_file = true
				parentNode.children.set(lastPart, fileNode)
			}
			break
		case 'unlink':
			deleteBranchFromRoot(directory.structure, pathParts, true)
			break
		case 'addDir':
			parentNode = getParentNodeOfFilePath(directory.structure, pathParts)
			// Add a directory
			if (!parentNode.children.has(lastPart)) {
				const dirNode = new Node()
				dirNode.is_file = false
				parentNode.children.set(lastPart, dirNode)
			}
			break
		case 'unlinkDir':
			deleteBranchFromRoot(directory.structure, pathParts)
			break
		case 'change':
			// Update file (no structural change needed)
			break
		default:
			break
	}
}
