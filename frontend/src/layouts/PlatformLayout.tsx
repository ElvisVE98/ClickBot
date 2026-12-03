import React, { useState, useRef, useEffect } from 'react';
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  PackageOpen, 
  Users, 
  Boxes, 
  LogOut, 
  MessageCircle, 
  X, 
  Send, 
  Bot, 
  User, 
  Sun, 
  Moon, 
  HelpCircle, 
  ChevronDown, 
  DollarSign
} from 'lucide-react';
import api from '../services/api';

interface Message {
  text: string;
  sender: 'user' | 'bot';
}

interface UserProfile {
  id: number;
  username: string;
  email: string;
  is_admin: boolean;
}

/**
 * PlatformLayout - Layout maestro privado para el panel de administración.
 * Gestiona el Modo Claro/Oscuro, el control de accesos según el Rol (Admin vs Empleado),
 * el menú del Perfil de Usuario, el modal de Soporte Técnico y el Chatbot flotante de Gemini IA.
 */
const PlatformLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Estados de Configuración y Rol
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingRole, setLoadingRole] = useState(true);

  // Modo Claro / Oscuro
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
    return true; // Predeterminado: oscuro
  });

  // Toggles de Modales y Dropdowns
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);

  // Formulario Perfil y Clave
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword1, setNewPassword1] = useState('');
  const [newPassword2, setNewPassword2] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  // Formulario de Soporte
  const [supportMessage, setSupportMessage] = useState('');
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportSuccess, setSupportSuccess] = useState<string | null>(null);

  // Chatbot Flotante (Gemini AI)
  const [chatOpen, setChatOpen] = useState(false);
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatMessages, setChatMessages] = useState<Message[]>([
    { text: '¡Hola! Soy tu asistente de ClickBot. Pregúntame sobre ventas, stock o recomendaciones de tu inventario.', sender: 'bot' }
  ]);
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Toggle Dark Mode
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  // Cargar rol y perfil al iniciar
  useEffect(() => {
    const fetchUserRole = async () => {
      try {
        const response = await api.get('/configuracion/');
        if (response.data.current_user) {
          const cur = response.data.current_user;
          setProfile(cur);
          setIsAdmin(cur.is_admin);
          setEditUsername(cur.username);
          setEditEmail(cur.email);
        }
      } catch (err) {
        console.error('Error de autenticación o sesión expirada:', err);
        navigate('/login');
      } finally {
        setLoadingRole(false);
      }
    };
    fetchUserRole();
  }, [navigate]);

  // Redirigir a empleados si intentan entrar a vistas de administrador manualmente
  useEffect(() => {
    if (!loadingRole && !isAdmin) {
      const adminOnlyPaths = ['/dashboard/productos', '/dashboard/proveedores', '/dashboard/usuarios'];
      if (adminOnlyPaths.includes(location.pathname)) {
        navigate('/dashboard/ventas');
      }
    }
  }, [location.pathname, isAdmin, loadingRole, navigate]);

  // Auto-scroll del Chatbot
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatLoading]);

  // Cierre de Sesión
  const handleLogout = async () => {
    try {
      await api.post('/salir/', {}, { headers: { 'Accept': 'application/json' } });
    } catch (err) {
      console.error('Error al cerrar sesión:', err);
    }
    navigate('/login');
  };

  // Modificar Datos del Perfil (Axios)
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    try {
      const response = await api.post('/api/perfil/actualizar/', {
        username: editUsername,
        email: editEmail
      });
      if (response.data.success) {
        setAuthSuccess(response.data.message);
        if (profile) setProfile({ ...profile, username: editUsername, email: editEmail });
        setTimeout(() => setEditProfileOpen(false), 2000);
      } else {
        setAuthError(response.data.error || 'Error al actualizar perfil.');
      }
    } catch (err: any) {
      setAuthError(err.response?.data?.error || 'Error de conexión.');
    }
  };

  // Modificar Contraseña (Axios)
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    try {
      const response = await api.post('/api/perfil/cambiar-password/', {
        current_password: currentPassword,
        new_password1: newPassword1,
        new_password2: newPassword2
      });
      if (response.data.success) {
        setAuthSuccess(response.data.message);
        setCurrentPassword('');
        setNewPassword1('');
        setNewPassword2('');
        setTimeout(() => setChangePasswordOpen(false), 2500);
      } else {
        setAuthError(response.data.error || 'Error al actualizar contraseña.');
      }
    } catch (err: any) {
      setAuthError(err.response?.data?.error || 'Error de conexión.');
    }
  };

  // Enviar mensaje de contacto de soporte (Axios)
  const handleSendSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupportLoading(true);
    setSupportSuccess(null);
    try {
      const response = await api.post('/api/enviar-contacto/', {
        nombre: profile?.username || 'Usuario Autenticado',
        correo: profile?.email || 'soporte@clickbot.store',
        mensaje: supportMessage
      });
      if (response.data.success) {
        setSupportSuccess('¡Consulta enviada! Tu mensaje de soporte ha sido enviado a nuestro correo.');
        setSupportMessage('');
        setTimeout(() => setSupportModalOpen(false), 3500);
      }
    } catch (err) {
      console.error(err);
      alert('Error de conexión.');
    } finally {
      setSupportLoading(false);
    }
  };

  // Enviar pregunta a Gemini Chatbot
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = chatQuestion.trim();
    if (!query || chatLoading) return;

    setChatQuestion('');
    setChatMessages(prev => [...prev, { text: query, sender: 'user' }]);
    setChatLoading(true);

    try {
      const response = await api.post('/chatbot_query/', { question: query });
      const answer = response.data.answer || 'No obtuve una respuesta.';
      setChatMessages(prev => [...prev, { text: answer, sender: 'bot' }]);
    } catch (err) {
      console.error(err);
      setChatMessages(prev => [...prev, { text: 'Error de conexión con el chatbot.', sender: 'bot' }]);
    } finally {
      setChatLoading(false);
    }
  };

  // Enlaces de navegación filtrados por el rol (rutas en español)
  const menuItems = isAdmin
    ? [
        { path: '/dashboard', label: 'Inicio', icon: LayoutDashboard },
        { path: '/dashboard/ventas', label: 'POS Ventas', icon: ShoppingCart },
        { path: '/dashboard/inventario', label: 'Inventario', icon: PackageOpen },
        { path: '/dashboard/productos', label: 'Productos', icon: Boxes },
        { path: '/dashboard/proveedores', label: 'Proveedores', icon: Users },
        { path: '/dashboard/usuarios', label: 'Colaboradores', icon: User },
      ]
    : [
        { path: '/dashboard/ventas', label: 'POS Ventas', icon: ShoppingCart },
        { path: '/dashboard/precios', label: 'Precios', icon: DollarSign },
      ];

  if (loadingRole) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Verificando sesión...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200 relative">
      
      {/* Sidebar Lateral */}
      <aside className="w-64 border-r border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-900/60 backdrop-blur flex flex-col z-30">
        <div className="h-16 flex items-center justify-center border-b border-slate-200 dark:border-slate-900">
          <span className="font-black text-base text-transparent bg-clip-text bg-gradient-to-r from-violet-600 to-amber-500 tracking-wider">
            🚀 PANEL CLICKBOT
          </span>
        </div>
        <nav className="flex-grow p-4 space-y-1.5">
          {menuItems.map(item => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-2.5 text-xs font-bold rounded-xl border transition-all ${
                  isActive 
                    ? 'bg-gradient-to-r from-violet-600/10 to-amber-500/5 dark:from-violet-600/30 dark:to-amber-500/10 border-violet-200 dark:border-violet-500/20 text-violet-700 dark:text-white' 
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/40 hover:text-slate-700 dark:hover:text-slate-200 border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-violet-600 dark:text-violet-400' : 'text-slate-400 dark:text-slate-500'}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        
        <div className="p-4 border-t border-slate-200 dark:border-slate-900">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Contenido Principal */}
      <div className="flex-grow flex flex-col z-20 overflow-hidden">
        <header className="h-16 border-b border-slate-200 dark:border-slate-900 bg-white/80 dark:bg-slate-900/35 backdrop-blur flex items-center justify-between px-8 z-30">
          <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500">
            ClickBot {isAdmin ? 'Admin' : 'Vendedor'}
          </span>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setSupportModalOpen(true)}
              className="p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              title="Soporte Técnico"
            >
              <HelpCircle className="w-4 h-4" />
              Soporte
            </button>

            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-655 dark:text-slate-300 transition-colors cursor-pointer"
              title="Cambiar Tema"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-violet-600" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-1.5 focus:outline-none cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-gradient-to-r from-violet-500 to-amber-500 flex items-center justify-center text-slate-950 font-bold text-xs">
                  {profile?.username ? profile.username[0].toUpperCase() : 'U'}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-2 z-50 text-xs">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="block font-bold text-slate-900 dark:text-white truncate">@{profile?.username}</span>
                    <span className="block text-[10px] text-slate-400 truncate">{profile?.email}</span>
                  </div>
                  <button
                    onClick={() => { setEditProfileOpen(true); setProfileDropdownOpen(false); }}
                    className="w-full text-left px-4 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Editar Perfil
                  </button>
                  <button
                    onClick={() => { setChangePasswordOpen(true); setProfileDropdownOpen(false); }}
                    className="w-full text-left px-4 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cambiar Contraseña
                  </button>
                  {isAdmin && (
                    <Link
                      to="/dashboard/usuarios"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="block w-full text-left px-4 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      Colaboradores
                    </Link>
                  )}
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-2 text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer border-t border-slate-100 dark:border-slate-800"
                  >
                    Cerrar Sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-grow p-8 overflow-y-auto bg-slate-50 dark:bg-slate-950 transition-colors">
          <Outlet />
        </main>
      </div>

      {/* Modales Perfil */}
      {editProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-slate-900 dark:text-white font-bold text-sm">Editar Datos de Perfil</h3>
            {authError && <div className="p-2.5 bg-rose-500/10 text-rose-500 rounded text-xs">{authError}</div>}
            {authSuccess && <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded text-xs">{authSuccess}</div>}
            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Nombre de Usuario</label>
                <input
                  type="text"
                  value={editUsername}
                  onChange={e => setEditUsername(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Correo Electrónico</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={e => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                  required
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" className="px-4 py-2 bg-emerald-450 text-slate-955 font-bold rounded-lg cursor-pointer">
                  Actualizar
                </button>
                <button type="button" onClick={() => setEditProfileOpen(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-lg cursor-pointer">
                  Cerrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {changePasswordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-slate-900 dark:text-white font-bold text-sm">Modificar Clave de Acceso</h3>
            {authError && <div className="p-2.5 bg-rose-500/10 text-rose-500 rounded text-xs">{authError}</div>}
            {authSuccess && <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded text-xs">{authSuccess}</div>}
            <form onSubmit={handleSavePassword} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Contraseña Actual</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Nueva Contraseña</label>
                <input
                  type="password"
                  value={newPassword1}
                  onChange={e => setNewPassword1(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Repetir Nueva Contraseña</label>
                <input
                  type="password"
                  value={newPassword2}
                  onChange={e => setNewPassword2(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                  required
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="submit" className="px-4 py-2 bg-emerald-450 text-slate-955 font-bold rounded-lg cursor-pointer">
                  Cambiar Clave
                </button>
                <button type="button" onClick={() => setChangePasswordOpen(false)} className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-lg cursor-pointer">
                  Cerrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {supportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-slate-900 dark:text-white font-bold text-base flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-violet-500" />
              Soporte Técnico
            </h3>
            <p className="text-xs text-slate-450">Describe tu problema técnico o consulta directamente al equipo.</p>
            {supportSuccess && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl text-[11px] leading-relaxed">
                {supportSuccess}
              </div>
            )}
            <form onSubmit={handleSendSupport} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">Mensaje de Consulta</label>
                <textarea
                  value={supportMessage}
                  onChange={e => setSupportMessage(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white resize-none"
                  placeholder="Detalla tu requerimiento de soporte aquí..."
                  required
                  disabled={supportLoading}
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={supportLoading}
                  className="px-4 py-2 bg-gradient-to-r from-violet-500 to-amber-500 text-slate-955 font-bold rounded-lg cursor-pointer"
                >
                  {supportLoading ? 'Enviando...' : 'Enviar'}
                </button>
                <button
                  type="button"
                  onClick={() => setSupportModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-lg cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Widget Chatbot */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
        {chatOpen && (
          <div className="w-80 sm:w-96 h-[460px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col mb-4 overflow-hidden">
            <div className="h-14 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 px-4 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                <div>
                  <h4 className="font-bold text-xs text-slate-900 dark:text-white">Chatbot IA Gemini</h4>
                  <span className="text-[8px] text-emerald-600 dark:text-emerald-400">● Conectado</span>
                </div>
              </div>
              <button onClick={() => setChatOpen(false)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-grow p-4 overflow-y-auto space-y-3 flex flex-col bg-slate-50 dark:bg-slate-900">
              {chatMessages.map((msg, i) => (
                <div key={i} className={`flex items-start gap-2.5 max-w-[85%] ${msg.sender === 'user' ? 'self-end flex-row-reverse' : 'self-start'}`}>
                  <div className={`w-6 h-6 rounded flex items-center justify-center flex-shrink-0 text-[10px] ${
                    msg.sender === 'user' ? 'bg-violet-600 text-white font-bold' : 'bg-slate-200 dark:bg-slate-800 text-violet-600 dark:text-violet-400'
                  }`}>
                    {msg.sender === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div className={`p-3 rounded-xl border text-[11px] leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-violet-500/10 border-violet-500/20 text-slate-900 dark:text-slate-100 rounded-tr-none'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-tl-none shadow-sm'
                  }`}>
                    <p className="whitespace-pre-line">{msg.text}</p>
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex items-start gap-2.5 self-start">
                  <div className="w-6 h-6 rounded bg-slate-200 dark:bg-slate-800 text-violet-500 flex items-center justify-center">
                    <Bot className="w-4 h-4 animate-pulse" />
                  </div>
                  <div className="p-3 rounded-xl border bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400 text-[11px] rounded-tl-none animate-pulse">
                    Procesando...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={handleSendChat} className="p-3 bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex gap-2">
              <input
                type="text"
                value={chatQuestion}
                onChange={e => setChatQuestion(e.target.value)}
                placeholder="Pregunta sobre ventas o stock..."
                className="flex-grow px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px] text-slate-800 dark:text-white focus:outline-none"
                disabled={chatLoading}
              />
              <button type="submit" disabled={chatLoading} className="px-3 bg-violet-600 hover:bg-violet-500 text-white rounded-lg flex items-center justify-center cursor-pointer">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}

        <button
          onClick={() => setChatOpen(!chatOpen)}
          className="w-14 h-14 rounded-full bg-gradient-to-r from-violet-600 to-amber-500 hover:from-violet-500 hover:to-amber-400 text-slate-950 shadow-2xl flex items-center justify-center hover:scale-105 transition-all cursor-pointer"
        >
          {chatOpen ? <X className="w-6 h-6 text-slate-950" /> : <MessageCircle className="w-6 h-6 text-slate-950" />}
        </button>
      </div>

    </div>
  );
};

export default PlatformLayout;
