import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './clean-ui.css';
import './responsive.css';
import './editorial.css';
createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
import './news-images.css';
import './ios-app.css';
import './terminal.css';
import './professional.css';
import './dashboard.css';

// On iPhone, Home Screen installation opens standalone. Registration is HTTPS-only (localhost allowed for development).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('PWA não registrada:', error));
  });
}
