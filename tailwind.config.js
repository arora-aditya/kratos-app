/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './frontend/app/**/*.{js,ts,jsx,tsx,mdx}',
    './stories/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'background': '#282a36',
        'foreground': '#f8f8f2',
        'comment': '#6272a4',
        'cyan': '#8be9fd',
        'green': '#50fa7b',
        'orange': '#ffb86c',
        'pink': '#ff79c6',
        'purple': '#bd93f9',
        'red': '#ff5555',
        'yellow': '#f1fa8c',
      },
      fontFamily: {
        'code': ['Hack', 'Consolas', "'Courier New'", 'Courier', 'monospace'],
        'normal': ["'Source Sans Pro'", 'Arial', 'Helvetica', 'sans-serif'],
      },
      borderRadius: {
        'round': '8px',
      },
      fontSize: {
        'base': '13px',
      },
    },
  },
  plugins: [],
}