import { createElement, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'

import { store } from './app/store.js'
import './styles/tokens.css'
import './styles/global.css'
import './styles/layout.css'
import App from './App.jsx'

// Entry stays JSX-free (spec §6 names this file index.js; JSX lives in
// .jsx modules). Provider → Router → App.
createRoot(document.getElementById('root')).render(
  createElement(
    StrictMode,
    null,
    createElement(
      Provider,
      { store },
      createElement(BrowserRouter, null, createElement(App)),
    ),
  ),
)