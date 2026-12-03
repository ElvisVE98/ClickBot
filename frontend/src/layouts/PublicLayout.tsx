import React, { useState, useEffect } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Sun, Moon } from 'lucide-react';

/**
 * PublicLayout - Layout maestro para la Landing Page pública.
 * Soporta alternancia entre Modo Claro y Oscuro de forma integrada y persistente.
 */
const PublicLayout: React.FC = () => {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
    return true; // Predeterminado: oscuro
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-sans transition-colors duration-250">
      
      {/* Cabecera / Barra de navegación */}
      <header className="border-b border-slate-200 dark:border-slate-900 bg-white/90 dark:bg-slate-950/80 backdrop-blur sticky top-0 z-50 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-bold text-xl tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-violet-600 to-amber-500 dark:from-violet-400 dark:to-amber-400">
            <span>🚀 ClickBot</span>
          </Link>
          <nav className="flex items-center gap-6">
            <Link to="/" className="text-sm font-medium hover:text-amber-500 transition-colors">
              Inicio
            </Link>
            <a href="#soluciones" className="text-sm font-medium hover:text-amber-500 transition-colors">
              Soluciones
            </a>
            <a href="#transformacion" className="text-sm font-medium hover:text-amber-500 transition-colors">
              Evolución
            </a>
            <a href="#equipo" className="text-sm font-medium hover:text-amber-500 transition-colors">
              Equipo
            </a>
            <a href="#contacto" className="text-sm font-medium hover:text-amber-500 transition-colors mr-2">
              Contacto
            </a>

            {/* Toggle de Modo Claro/Oscuro */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg text-slate-650 dark:text-slate-350 transition-colors cursor-pointer"
              title="Cambiar Tema"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-violet-600" />}
            </button>

            <Link
              to="/login"
              className="px-4 py-2 text-sm font-extrabold text-white bg-violet-600 hover:bg-violet-500 rounded-lg shadow transition-all cursor-pointer"
            >
              Iniciar Sesión
            </Link>
          </nav>
        </div>
      </header>

      {/* Contenido dinámico renderizado por react-router */}
      <main className="flex-grow">
        <Outlet />
      </main>

      {/* Pie de página */}
      <footer className="border-t border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-950 py-8 text-center text-xs text-slate-500 dark:text-slate-600 transition-colors">
        <p>&copy; {new Date().getFullYear()} ClickBot Inc. Todos los derechos reservados.</p>
      </footer>
    </div>
  );
};

export default PublicLayout;
