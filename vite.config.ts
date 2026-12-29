import { defineConfig } from 'vite'

// Keep the character guide independent of the 3D renderer and terrain downloads.
export default defineConfig({
  build: {
    // Existing atlas tabs can instantiate a worker after a local rebuild.
    emptyOutDir: false,
    rolldownOptions: {
      input: ['index.html', 'characters.html'],
    },
  },
})
