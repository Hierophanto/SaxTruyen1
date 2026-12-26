import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

// Saved theme, else the system's. Set before the first render so the page never flashes the other one.
const saved = localStorage.getItem('theme');
document.documentElement.dataset.theme = ['light', 'dark'].includes(saved) ? saved
  : matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';

// ponytail: no <StrictMode> — it double-runs effects in dev, double-counting site and title views.
createRoot(document.getElementById('root')).render(<App />);
