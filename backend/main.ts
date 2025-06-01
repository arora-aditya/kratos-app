import chokidar, { FSWatcher } from 'chokidar'
import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import electronIsDev from 'electron-is-dev'
import log from 'electron-log'
import ElectronStore from 'electron-store'
import electronUpdater from 'electron-updater'
import path from 'node:path'
import { dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const { autoUpdater } = electronUpdater
let appWindow: BrowserWindow | null = null

// Directory watcher event emitter
let watcher: FSWatcher | null = null

// Track sync status
let isSyncing = false
const pendingSyncFiles = new Set<string>()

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
		width: 400,
		height: 300,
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

// Helper to send updates to renderer
const sendDirectoryUpdate = (event: string, filePath: string) => {
	if (appWindow) {
		appWindow.webContents.send('directory:update', { event, filePath })
	}
}

// Helper to sync file changes with backend
const syncFileWithBackend = async (event: string, filePath: string) => {
	try {
		// Avoid duplicate sync requests for the same file
		if (pendingSyncFiles.has(filePath)) {
			return
		}

		pendingSyncFiles.add(filePath)

		// Send sync request to renderer process which has access to API service
		if (appWindow) {
			appWindow.webContents.send('sync:file-change', { event, filePath })
		}

		// Remove from pending after a delay
		setTimeout(() => {
			pendingSyncFiles.delete(filePath)
		}, 5000)
	} catch (error) {
		console.error(`Failed to sync file change: ${error}`)
	}
}

// Helper to perform initial directory sync
const performInitialSync = async (dirPath: string) => {
	try {
		isSyncing = true

		// Send initial sync request to renderer
		if (appWindow) {
			appWindow.webContents.send('sync:initial', { dirPath })
		}

		console.log(`Started initial sync for: ${dirPath}`)
	} catch (error) {
		console.error(`Failed to perform initial sync: ${error}`)
	} finally {
		isSyncing = false
	}
}

const watchDirectory = async (dirPath: string) => {
	if (watcher) {
		await watcher.close()
	}
	watcher = chokidar.watch(dirPath, {
		ignored: (path, stats) => {
			// Explicitly return a boolean to satisfy type constraints
			return stats?.isFile() === true && path.startsWith('.')
		},
		persistent: true,
		ignoreInitial: false,
		depth: Infinity,
	})
	watcher.on('all', (event: string, filePath: string) => {
		sendDirectoryUpdate(event, filePath)

		// Also sync changes with backend (with debouncing)
		if (!isSyncing && (event === 'add' || event === 'change')) {
			syncFileWithBackend(event, filePath)
		}
	})

	// Perform initial sync after watcher is set up
	setTimeout(() => {
		performInitialSync(dirPath)
	}, 1000) // Small delay to ensure watcher is fully initialized
	return `Watching ${dirPath}`
}

// IPC handler to start watching a directory recursively
ipcMain.handle('directory:watch', async (_event, dirPath: string) => {
	const result = await watchDirectory(dirPath)
	return result
})

// IPC handler for sync completion notifications
ipcMain.handle(
	'sync:completed',
	async (
		_event,
		data: { type: string; success: boolean; details?: unknown }
	) => {
		console.log(
			`Sync completed: ${data.type}, success: ${data.success}`,
			data.details
		)
		return true
	}
)

// IPC handler for sync error notifications
ipcMain.handle(
	'sync:error',
	async (_event, data: { type: string; error: string; filePath?: string }) => {
		console.error(`Sync error: ${data.type}`, data.error, data.filePath)
		return true
	}
)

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
