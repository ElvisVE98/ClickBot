import axios from 'axios';

// Centralización del cliente HTTP para comunicarse con el Backend en Django.
// La URL base por defecto apunta a localhost en el puerto 8000.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: true, // Permite el envío de cookies de sesión (importante para auth de Django)
});

// Interceptor opcional para inyectar token CSRF de Django de las cookies si está presente
api.interceptors.request.use((config) => {
  const getCookie = (name: string): string | null => {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop()?.split(';').shift() || null;
    return null;
  };

  const csrfToken = getCookie('csrftoken');
  if (csrfToken && config.headers) {
    config.headers['X-CSRFToken'] = csrfToken;
  }
  return config;
});

export default api;
