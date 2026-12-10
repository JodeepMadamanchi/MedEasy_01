/**
 * @module main
 * React 19 application bootstrap mounting the root ClarityLab component.
 */
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(<App />);
}
