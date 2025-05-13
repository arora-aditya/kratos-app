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
	// @ts-ignore
	return store.get(key)
}

function storeSet(key: string, value: any) {
	// @ts-ignore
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
		const unused = watchDirectory(result)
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
	})
	return `Watching ${dirPath}`
}

// IPC handler to start watching a directory recursively
ipcMain.handle('directory:watch', async (_event, dirPath: string) => {
	return watchDirectory(dirPath)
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
