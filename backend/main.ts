import path from 'node:path'
import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import log from 'electron-log'
import electronUpdater from 'electron-updater'
import electronIsDev from 'electron-is-dev'
import ElectronStore from 'electron-store'
import { fileURLToPath } from 'url'
import { dirname } from 'path'
import chokidar, { FSWatcher } from 'chokidar'
import { EventEmitter } from 'events'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const { autoUpdater } = electronUpdater
let appWindow: BrowserWindow | null = null
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const store = new ElectronStore()

// Directory watcher event emitter
const directoryWatcherEmitter = new EventEmitter()
let watcher: FSWatcher | null = null

// Helper to send updates to renderer
function sendDirectoryUpdate(event: string, filePath: string) {
	if (appWindow) {
		appWindow.webContents.send('directory:update', { event, filePath })
	}
}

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
 *                                IPC Main Events
 * ======================================================================================
 */

ipcMain.handle('sample:ping', () => {
	return 'pong'
})

// IPC handler to start watching a directory recursively
ipcMain.handle('directory:watch', async (_event, dirPath: string) => {
	if (watcher) {
		await watcher.close()
	}
	watcher = chokidar.watch(dirPath, { persistent: true, ignoreInitial: false, depth: Infinity })
	watcher.on('all', (event: string, filePath: string) => {
		sendDirectoryUpdate(event, filePath)
	})
	return `Watching ${dirPath}`
})

// IPC handler to open a folder selection dialog
ipcMain.handle('dialog:selectDirectory', async () => {
	const result = await dialog.showOpenDialog({
		properties: ['openDirectory']
	})
	if (result.canceled || result.filePaths.length === 0) {
		return null
	}
	return result.filePaths[0]
})
