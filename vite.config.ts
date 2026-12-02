import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

// The API runs separately (npm run dev starts both); /api is proxied so the browser sees one origin.
export default defineConfig({
    plugins: [react()],
    server: {
        port: 5273,
        proxy: { "/api": process.env.VITE_API_PROXY ?? "http://localhost:8873" },
    },
})
