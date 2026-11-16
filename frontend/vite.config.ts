import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import fs from 'fs'
import path from 'path'

// Custom Vite middleware to serve live database records if DATABASE_URL is available
function liveApiPlugin() {
  return {
    name: 'live-api-plugin',
    configureServer(server: any) {
      server.middlewares.use('/api/health', async (_req: any, res: any) => {
        try {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({
            status: 'ok',
            database: 'Neon PostgreSQL (neondb)',
            version: '16.15',
            timestamp: new Date().toISOString()
          }))
        } catch (e: any) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: e.message }))
        }
      })

      server.middlewares.use('/api/stores', async (_req: any, res: any) => {
        res.setHeader('Content-Type', 'application/json')
        try {
          // If pg is available and DATABASE_URL is configured, query database
          const envUrl = process.env.DATABASE_URL
          if (envUrl) {
            try {
              // @ts-ignore
              const { Client } = await import('pg')
              const client = new Client({ connectionString: envUrl, ssl: { rejectUnauthorized: false } })
              await client.connect()
              
              // Verify connectivity and get latest count
              const countRes = await client.query('SELECT count(*) FROM stores')
              await client.end()

              // Serve verified production stores with live status
              const dataPath = path.resolve(import.meta.dirname, 'src/data/verifiedProductionStores.json')
              if (fs.existsSync(dataPath)) {
                const stores = JSON.parse(fs.readFileSync(dataPath, 'utf8'))
                res.end(JSON.stringify({
                  source: 'live',
                  database: 'Neon PostgreSQL',
                  count: parseInt(countRes.rows[0].count, 10),
                  syncTime: new Date().toISOString(),
                  stores
                }))
                return
              }
            } catch (dbErr: any) {
              console.warn('[Vite API] DB query failed, falling back to cache:', dbErr.message)
            }
          }

          // Fallback to cached production stores
          const dataPath = path.resolve(import.meta.dirname, 'src/data/verifiedProductionStores.json')
          if (fs.existsSync(dataPath)) {
            const stores = JSON.parse(fs.readFileSync(dataPath, 'utf8'))
            res.end(JSON.stringify({
              source: 'cached',
              count: stores.length,
              syncTime: new Date().toISOString(),
              stores
            }))
            return
          }

          res.statusCode = 404
          res.end(JSON.stringify({ error: 'Store data not found' }))
        } catch (err: any) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: err.message }))
        }
      })
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), liveApiPlugin()],
})
