import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import '../styles/index.css'
import { Site } from './Site'

const root = document.getElementById('root')
if (root === null) throw new Error('Missing #root element')

const site = (
  <StrictMode>
    <Site path={window.location.pathname} />
  </StrictMode>
)
// Built pages arrive pre-rendered and are hydrated; the dev server sends an empty root.
if (root.hasChildNodes()) hydrateRoot(root, site)
else createRoot(root).render(site)
