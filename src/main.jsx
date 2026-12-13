import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

const boot = window.__hsBoot || Promise.resolve(false)

boot.then((authHint) => {
  const el = document.getElementById('root')
  createRoot(el).render(
    <StrictMode>
      <App authHint={Boolean(authHint)} />
    </StrictMode>,
  )
})
