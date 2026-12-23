import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import Toasts from './components/Toasts';
import { PopupProvider } from './components/Popup';
import App from './App.jsx';
import './styles.css';
import './actions.css';
import './interface.css';
import './components/notifications.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <PopupProvider>
          <App />
        </PopupProvider>
        <Toasts />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
