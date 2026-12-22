import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { loadSaveData } from './game/catalog';
import { fetchCity } from './game/downtown';
import './index.css';

// A player who left off in a city that loads on demand waits for it here; everyone else starts at once.
// If it fails, the engine starts them downtown and tries again.
fetchCity(loadSaveData().currentMap)
  .catch(() => {})
  .then(() => createRoot(document.getElementById('root')!).render(<App />));
