import chokidar, { FSWatcher } from 'chokidar'
import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import electronIsDev from 'electron-is-dev'
import log from 'electron-log'
import ElectronStore from 'electron-store'
import electronUpdater from 'electron-updater'
import fs from 'fs'
import crypto from 'crypto'
import path from 'node:path'
import { dirname } from 'path'
import { fileURLToPath } from 'url'
import { fileOperations } from './file-operations.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const { autoUpdater } = electronUpdater
let appWindow: BrowserWindow | null = null

// Directory watcher
let watcher: FSWatcher | null = null

// Track debouncing for file changes
const pendingChanges = new Set<string>()
const changeBuffer = new Map<string, { event: string; filePath: string }>()

class AppUpdater {
	constructor() {
		log.transports.file.level = 'info'
		autoUpdater.logger = log
		autoUpdater.checkForUpdatesAndNotify()
	}
}

const installExtensions = async () => {
	/**
	 * NOTE:
	 * As of writing this comment, Electron does not support the `scripting` API,
	 * which causes errors in the REACT_DEVELOPER_TOOLS extension.
	 * A possible workaround could be to downgrade the extension but you're on your own with that.
	 */
	/*
	const {
		default: electronDevtoolsInstaller,
		//REACT_DEVELOPER_TOOLS,
		REDUX_DEVTOOLS,
	} = await import('electron-devtools-installer')
	// @ts-expect-error Weird behaviour
	electronDevtoolsInstaller.default([REDUX_DEVTOOLS]).catch(console.log)
	*/
}

const spawnAppWindow = async () => {
	if (electronIsDev) await installExtensions()

	const RESOURCES_PATH = electronIsDev
		? path.join(__dirname, '../../assets')
		: path.join(process.resourcesPath, 'assets')

	const getAssetPath = (...paths: string[]): string => {
		return path.join(RESOURCES_PATH, ...paths)
	}

	const PRELOAD_PATH = path.join(__dirname, 'preload.js')

	appWindow = new BrowserWindow({
		width: 800,
		height: 600,
		icon: getAssetPath('icon.png'),
		show: false,
		webPreferences: {
			preload: PRELOAD_PATH,
		},
	})

	appWindow.loadURL(
		electronIsDev
			? 'http://localhost:3000'
			: `file://${path.join(__dirname, '../../frontend/build/index.html')}`
	)
	appWindow.setMenu(null)
	appWindow.show()

	appWindow.on('closed', () => {
		appWindow = null
	})
}

app.on('ready', () => {
	new AppUpdater()
	spawnAppWindow()
})

app.on('window-all-closed', () => {
	if (process.platform !== 'darwin') {
		app.quit()
	}
})

/*
 * ======================================================================================
 *                                Store
 * ======================================================================================
 */

const store = new ElectronStore()

function storeGet(key: string) {
	// @ts-expect-error - store.get has dynamic typing
	return store.get(key)
}

function storeSet(key: string, value: unknown) {
	// @ts-expect-error - store.set has dynamic typing
	store.set(key, value)
}

/*
 * ======================================================================================
 *                                File Change Event Handling
 * ======================================================================================
 */

// Batch and dispatch file changes to UI
const batchDispatchChanges = () => {
	if (changeBuffer.size === 0) return

	const changes = Array.from(changeBuffer.values())
	changeBuffer.clear()

	if (appWindow) {
		appWindow.webContents.send('file-changes-batch', { changes })
	}
	console.log(`Dispatched ${changes.length} file changes`)
}

// Dispatch single file change
const dispatchFileChange = (event: string, filePath: string) => {
	// Avoid duplicate events for the same file
	if (pendingChanges.has(filePath)) {
		return
	}

	pendingChanges.add(filePath)
	changeBuffer.set(filePath, { event, filePath })

	// Remove from pending after debounce period
	setTimeout(() => {
		pendingChanges.delete(filePath)
	}, 1000)
}

// Batch dispatch every 500ms
setInterval(batchDispatchChanges, 500)

/*
 * ======================================================================================
 *                                Directory Watching
 * ======================================================================================
 */

const watchDirectory = async (dirPath: string) => {
	if (watcher) {
		await watcher.close()
	}

	// Safety check: prevent watching the application directory itself
	const appDir = path.resolve(__dirname, '../..')
	const resolvedPath = path.resolve(dirPath)
	if (resolvedPath === appDir || appDir.startsWith(resolvedPath + path.sep)) {
		console.warn(
			`Warning: Cannot watch the application directory or its parent directories. Path: ${dirPath}`
		)
		if (appWindow) {
			appWindow.webContents.send('watch-error', {
				error:
					'Cannot watch the application directory or its parent directories',
			})
		}
		return 'Error: Cannot watch application directory'
	}

	watcher = chokidar.watch(dirPath, {
		ignored: [
			// Ignore hidden files and directories
			/(^|[/\\])\../,
			// Ignore node_modules
			/node_modules/,
			// Ignore build directories
			/(^|[/\\])(build|dist|\.next|out)\//,
			// Ignore log files
			/\.log$/,
			// Ignore git directory
			/\.git/,
			// Ignore cache directories
			/(^|[/\\])(\.cache|\.parcel-cache|\.yarn)\//,
			// Ignore TypeScript build info
			/\.tsbuildinfo$/,
			// Ignore coverage directories
			/(^|[/\\])coverage\//,
			// Ignore temporary files
			/\.(tmp|temp)$/,
			// Ignore OS-specific files
			/(^|[/\\])(Thumbs\.db|\.DS_Store)$/i,
		],
		persistent: true,
		ignoreInitial: false,
		depth: Infinity,
	})

	watcher.on('all', (event: string, filePath: string) => {
		dispatchFileChange(event, filePath)
	})

	// Send initial directory scan notification
	setTimeout(() => {
		if (appWindow) {
			appWindow.webContents.send('directory-scan-complete', { dirPath })
		}
		console.log(`Directory scan completed for: ${dirPath}`)
	}, 1000)

	return `Watching ${dirPath}`
}

/*
 * ======================================================================================
 *                                IPC Main Events
 * ======================================================================================
 */

ipcMain.handle('sample:ping', () => {
	return 'pong'
})

ipcMain.handle('get-default-watched-dir', () => {
	const result = storeGet('watchedDir') as string
	if (result) {
		void watchDirectory(result)
		return result
	}
	return null
})

// IPC handler to start watching a directory recursively
ipcMain.handle('directory:watch', async (_event, dirPath: string) => {
	const result = await watchDirectory(dirPath)
	return result
})

// IPC handler to open a folder selection dialog
ipcMain.handle('dialog:selectDirectory', async () => {
	const result = await dialog.showOpenDialog({
		properties: ['openDirectory'],
	})
	if (result.canceled || result.filePaths.length === 0) {
		return null
	}
	storeSet('watchedDir', result.filePaths[0] as string)
	return result.filePaths[0]
})

/*
 * ======================================================================================
 *                                File Sync IPC Handlers
 * ======================================================================================
 */

// Generate file hash
ipcMain.handle('file:generateHash', async (_event, filePath: string) => {
	try {
		const fileBuffer = fs.readFileSync(filePath)
		return crypto
			.createHash('md5')
			.update(new Uint8Array(fileBuffer))
			.digest('hex')
	} catch (error) {
		throw new Error(`Failed to generate hash for ${filePath}: ${error}`)
	}
})

// Get file stats
ipcMain.handle('file:getStats', async (_event, filePath: string) => {
	try {
		const stats = fs.statSync(filePath)
		return {
			size: stats.size,
			lastModified: stats.mtime.toISOString(),
		}
	} catch (error) {
		throw new Error(`Failed to get stats for ${filePath}: ${error}`)
	}
})

// Sync single file - combine hash and stats
ipcMain.handle(
	'file:sync',
	async (
		_event,
		filePath: string,
		fileName: string,
		folderId: number,
		userId: number = 1
	) => {
		try {
			// Generate hash
			const fileBuffer = fs.readFileSync(filePath)
			const fileHash = crypto
				.createHash('md5')
				.update(new Uint8Array(fileBuffer))
				.digest('hex')

			// Get stats
			const stats = fs.statSync(filePath)

			return {
				file_path: filePath,
				file_name: fileName,
				file_hash: fileHash,
				folder_id: folderId,
				user_id: userId,
				file_size: stats.size,
				last_modified: stats.mtime.toISOString(),
			}
		} catch (error) {
			throw new Error(`Failed to sync file ${filePath}: ${error}`)
		}
	}
)

/*
 * ======================================================================================
 *                                File Move IPC Handlers
 * ======================================================================================
 */

// Move a single file
ipcMain.handle(
	'file:move',
	async (
		_event,
		sourceFilePath: string,
		destinationFolderPath: string,
		fileName: string
	) => {
		try {
			const result = await fileOperations.moveFile({
				sourceFilePath,
				destinationFolderPath,
				fileName,
			})
			return result
		} catch (error) {
			throw new Error(`Failed to move file: ${error}`)
		}
	}
)

// Move multiple files
ipcMain.handle(
	'file:moveMultiple',
	async (
		_event,
		operations: Array<{
			sourceFilePath: string
			destinationFolderPath: string
			fileName: string
		}>
	) => {
		try {
			const result = await fileOperations.moveFiles(operations)
			return result
		} catch (error) {
			throw new Error(`Failed to move files: ${error}`)
		}
	}
)

// Create directory
ipcMain.handle('directory:create', async (_event, dirPath: string) => {
	try {
		const success = await fileOperations.ensureDirectory(dirPath)
		return { success, path: dirPath }
	} catch (error) {
		throw new Error(`Failed to create directory: ${error}`)
	}
})
