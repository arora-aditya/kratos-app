'use client'

import styles from './page.module.css'
import { useEffect, useState } from 'react'
import { updateDirectory } from './util/directory'

export default function Home() {
	const [dirPath, setDirPath] = useState('')
	const [watching, setWatching] = useState(false)
	const [events, setEvents] = useState<{ event: string; filePath: string }[]>([])
	const [status, setStatus] = useState('')

	useEffect(() => {
		if (!window.BloopAPI) return	
		window.BloopAPI.onDirectoryUpdate((data) => {
			setEvents((prev) => [data, ...prev])
			updateDirectory(data.event, data.filePath)
		})
		window.BloopAPI.getDefaultWatchedDir().then((dirPath) => {
			if (dirPath) {
				setDirPath(dirPath)
				setWatching(true)
			}
		})
	}, []);

	const handleSelectDirectory = async () => {
		setStatus('')
		const selected = await window.BloopAPI.selectDirectory()
		if (selected) {
			setDirPath(selected)
			try {
				const msg = await window.BloopAPI.watchDirectory(selected)
				setWatching(true)
				setStatus(msg)
			} catch (e) {
				setStatus('Failed to watch directory')
			}
		}
	}

	return (
		<div className={styles.wrapper}>
			<main className={styles.main}>
				<div style={{ margin: '24px 0', width: '100%' }}>
					<button onClick={handleSelectDirectory} style={{ padding: '8px 16px', borderRadius: 4, background: '#8be9fd', color: '#222', border: 'none', marginRight: 8 }}>
						Select Folder
					</button>
					{dirPath && <span style={{ color: '#fff', marginRight: 16 }}>Watching: {dirPath}</span>}
					{status && <span style={{ color: '#50fa7b' }}>{status}</span>}
				</div>
				{watching && (
					<div style={{ width: '100%', maxHeight: 300, overflowY: 'auto', background: '#222', borderRadius: 8, padding: 12 }}>
						<h4 style={{ color: '#8be9fd' }}>Directory Events</h4>
						<ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
							{events.map((ev, idx) => (
								<li key={idx} style={{ color: '#fff', fontSize: 13, marginBottom: 4 }}>
									<strong>{ev.event}</strong>: {ev.filePath}
								</li>
							))}
						</ul>
					</div>
				)}
			</main>
		</div>
	)
}
