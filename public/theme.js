// Apply the stored theme before first paint (see src/app/theme.tsx).
try {
  const t = localStorage.getItem('noqueue-theme') || 'dark'
  const dark =
    t === 'dark' || (t === 'system' && !matchMedia('(prefers-color-scheme: light)').matches)
  document.documentElement.classList.toggle('dark', dark)
} catch {
  // No storage access: the default dark theme stands.
}
