import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

// ponytail: no <StrictMode> — it double-runs effects in dev, double-counting site and title views.
createRoot(document.getElementById('root')).render(<App />);
