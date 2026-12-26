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

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const { autoUpdater } = electronUpdater
let appWindow: BrowserWindow | null = null

// Directory watcher
let watcher: FSWatcher | null = null
let activeWatchedDir: string | null = null

// Track debouncing for file changes
const pendingChanges = new Set<string>()
const changeBuffer = new Map<string, { event: string; filePath: string }>()

class AppUpdater {
	constructor() {
		log.transports.file.level = 'info'
		autoUpdater.logger = log
		// Auto-updates are disabled by default until a signed release feed is configured.
		if (app.isPackaged && process.env.KRATOS_ENABLE_AUTO_UPDATE === 'true') {
			autoUpdater.checkForUpdatesAndNotify().catch(error => {
				log.error('Auto-update check failed:', error)
			})
		}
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
	const PROD_INDEX_PATH = path.resolve(
		path.join(__dirname, '../../frontend/build/index.html')
	)

	appWindow = new BrowserWindow({
		width: 800,
		height: 600,
		icon: getAssetPath('icon.png'),
		show: false,
		webPreferences: {
			preload: PRELOAD_PATH,
			nodeIntegration: false,
			contextIsolation: true,
			sandbox: true,
			webSecurity: true,
		},
	})

	appWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

	const isAllowedNavigationUrl = (rawUrl: string): boolean => {
		try {
			const parsed = new URL(rawUrl)
			if (parsed.protocol === 'app:') {
				return true
			}
			if (electronIsDev && parsed.origin === 'http://localhost:3000') {
				return true
			}
			if (
				!electronIsDev &&
				parsed.protocol === 'file:' &&
				path.resolve(fileURLToPath(parsed)) === PROD_INDEX_PATH
			) {
				return true
			}
			return false
		} catch {
			return false
		}
	}

	appWindow.webContents.on('will-navigate', (event, navigationUrl) => {
		if (!isAllowedNavigationUrl(navigationUrl)) {
			event.preventDefault()
			log.warn(`Blocked navigation to disallowed URL: ${navigationUrl}`)
		}
	})

	appWindow.loadURL(
		electronIsDev ? 'http://localhost:3000' : `file://${PROD_INDEX_PATH}`
	)
	appWindow.setMenu(null)
	appWindow.show()

	appWindow.on('closed', () => {
		appWindow = null
	})
}

app.on('ready', () => {
	if (app.isPackaged) {
		new AppUpdater()
	}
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
 *                                Path Scoping Helpers
 * ======================================================================================
 */

const resolveRealPath = (inputPath: string): string => {
	const resolved = path.resolve(inputPath)
	try {
		return fs.realpathSync(resolved)
	} catch (error) {
		const code = (error as NodeJS.ErrnoException).code
		if (code !== 'ENOENT') {
			throw error
		}

		// Handle a non-existent leaf by resolving the nearest existing ancestor
		const missingSegments: string[] = []
		let current = resolved
		while (true) {
			const parent = path.dirname(current)
			if (parent === current) {
				return resolved
			}
			missingSegments.unshift(path.basename(current))
			current = parent
			try {
				const realAncestor = fs.realpathSync(current)
				return path.join(realAncestor, ...missingSegments)
			} catch (ancestorError) {
				if ((ancestorError as NodeJS.ErrnoException).code !== 'ENOENT') {
					throw ancestorError
				}
			}
		}
	}
}

const assertPathWithinWatchedDir = (targetPath: string): string => {
	if (
		typeof targetPath !== 'string' ||
		targetPath.trim().length === 0 ||
		targetPath.includes('\0')
	) {
		throw new Error('Invalid file path')
	}

	if (!activeWatchedDir) {
		throw new Error('No watched directory is currently active')
	}

	const realWatchedDir = resolveRealPath(activeWatchedDir)
	const realTargetPath = resolveRealPath(targetPath)
	const relative = path.relative(realWatchedDir, realTargetPath)

	if (
		relative === '' ||
		relative === '..' ||
		relative.startsWith(`..${path.sep}`) ||
		path.isAbsolute(relative)
	) {
		throw new Error(
			'Access denied: path must be strictly inside the watched directory'
		)
	}

	return realTargetPath
}

/*
 * ======================================================================================
 *                                Directory Watching
 * ======================================================================================
 */

const watchDirectory = async (dirPath: string) => {
	if (
		typeof dirPath !== 'string' ||
		dirPath.trim().length === 0 ||
		dirPath.includes('\0')
	) {
		throw new Error('Invalid directory path')
	}

	// Safety check: prevent watching the application directory itself
	const appDir = resolveRealPath(path.join(__dirname, '../..'))
	const resolvedPath = resolveRealPath(dirPath)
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

	if (watcher) {
		await watcher.close()
		watcher = null
		activeWatchedDir = null
	}

	activeWatchedDir = resolvedPath

	watcher = chokidar.watch(resolvedPath, {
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
		const safePath = assertPathWithinWatchedDir(filePath)
		const fileBuffer = fs.readFileSync(safePath)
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
		const safePath = assertPathWithinWatchedDir(filePath)
		const stats = fs.statSync(safePath)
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
			const safePath = assertPathWithinWatchedDir(filePath)

			// Generate hash
			const fileBuffer = fs.readFileSync(safePath)
			const fileHash = crypto
				.createHash('md5')
				.update(new Uint8Array(fileBuffer))
				.digest('hex')

			// Get stats
			const stats = fs.statSync(safePath)

			return {
				file_path: safePath,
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
