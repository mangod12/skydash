import './index.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/common/ErrorBoundary.jsx'
import MotionPreferences from './components/common/MotionPreferences.jsx'

ReactDOM.createRoot(document.getElementById('app')).render(
  <React.StrictMode>
    <MotionPreferences>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </MotionPreferences>
  </React.StrictMode>,
)
