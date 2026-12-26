import './globals.css'

export const metadata = {
	title: 'Kratos',
	description:
		'Local-first AI file organizer desktop client built with Electron and Next.js.',
}

export default function RootLayout({
	children,
}: {
	children: React.ReactNode
}) {
	return (
		<html lang="en">
			<body>{children}</body>
		</html>
	)
}
