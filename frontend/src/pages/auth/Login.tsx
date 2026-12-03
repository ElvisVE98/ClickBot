import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { Lock, User, AlertCircle, Info } from 'lucide-react';

/**
 * Login - Vista de inicio de sesión de ClickBot.
 * Autentica al usuario en el backend enviando JSON a /login/ y guardando la sesión en cookies.
 */
const Login: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // POST al endpoint de login modificado con soporte de JSON
      const response = await api.post('/login/', {
        username,
        password
      }, {
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        }
      });

      if (response.data.success) {
        localStorage.setItem('last_user', username);
        // Redirigir a la plataforma privada
        navigate('/dashboard');
      } else {
        setError(response.data.error || 'Credenciales incorrectas');
      }
    } catch (err: any) {
      console.error('Error de autenticación:', err);
      if (err.response && err.response.data && err.response.data.error) {
        setError(err.response.data.error);
      } else {
        setError('Error al conectar con el servidor. Inténtalo de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-24 px-4">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-extrabold text-white mb-2">Ingreso al Panel</h2>
        <p className="text-slate-400 text-sm font-medium">Administración ClickBot Inteligente</p>
      </div>

      <div className="mb-6 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-sm">
        <p className="text-emerald-300 font-semibold mb-2 flex items-center gap-2">
          <Info className="w-4 h-4 flex-shrink-0" />
          Acceso de demostración
        </p>
        <p className="text-slate-300">
          Usuario: <span className="font-mono text-white">admin</span>
        </p>
        <p className="text-slate-300">
          Contraseña: <span className="font-mono text-white">administrador</span>
        </p>
        <button
          type="button"
          onClick={() => { setUsername('admin'); setPassword('administrador'); }}
          disabled={loading}
          className="mt-3 text-xs font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-4 cursor-pointer"
        >
          Autocompletar credenciales
        </button>
      </div>

      {error && (
        <div className="p-4 mb-6 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-400 text-sm flex gap-3 items-center">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-5 bg-slate-900/60 p-8 rounded-2xl border border-slate-800 backdrop-blur">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Nombre de Usuario
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-500" />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-slate-950 border border-slate-800 focus:border-emerald-500/50 rounded-xl text-white text-sm focus:outline-none transition-colors"
              placeholder="Usuario"
              required
              disabled={loading}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Contraseña
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-500" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-slate-950 border border-slate-800 focus:border-emerald-500/50 rounded-xl text-white text-sm focus:outline-none transition-colors"
              placeholder="••••••••"
              required
              disabled={loading}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-emerald-400 hover:bg-emerald-300 disabled:bg-emerald-500/50 text-slate-950 font-bold rounded-xl transition-all flex items-center justify-center gap-2 text-sm hover:shadow-lg hover:shadow-emerald-500/10 cursor-pointer"
        >
          {loading ? 'Validando...' : 'Iniciar Sesión'}
        </button>
      </form>
    </div>
  );
};

export default Login;
