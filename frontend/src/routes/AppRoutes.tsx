import React from 'react';
import { Routes, Route } from 'react-router-dom';

// Layouts
import PublicLayout from '../layouts/PublicLayout';
import PlatformLayout from '../layouts/PlatformLayout';

// Páginas Públicas / Landing Page
import LandingHome from '../pages/landing/LandingHome';
import ContactoPage from '../pages/landing/ContactoPage';

// Autenticación
import Login from '../pages/auth/Login';

// Plataforma Privada (Nombres de archivos y componentes en Español)
import Inicio from '../pages/platform/Inicio';
import Ventas from '../pages/platform/Ventas';
import Inventario from '../pages/platform/Inventario';
import Productos from '../pages/platform/Productos';
import Proveedores from '../pages/platform/Proveedores';
import Precios from '../pages/platform/Precios';
import Usuarios from '../pages/platform/Usuarios';

/**
 * AppRoutes - Configura las rutas principales de navegación de la SPA.
 * Define la Landing Page y agrupa los módulos privados bajo PlatformLayout,
 * en español según estándares solicitados.
 */
const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Rutas Públicas (Landing Page y Auth) */}
      <Route path="/" element={<PublicLayout />}>
        <Route index element={<LandingHome />} />
        <Route path="contacto" element={<ContactoPage />} />
        <Route path="login" element={<Login />} />
      </Route>

      {/* Rutas Privadas (Panel de Administración de ClickBot) */}
      <Route path="/dashboard" element={<PlatformLayout />}>
        <Route index element={<Inicio />} />
        <Route path="ventas" element={<Ventas />} />
        <Route path="inventario" element={<Inventario />} />
        <Route path="productos" element={<Productos />} />
        <Route path="proveedores" element={<Proveedores />} />
        <Route path="precios" element={<Precios />} />
        <Route path="usuarios" element={<Usuarios />} />
      </Route>
    </Routes>
  );
};

export default AppRoutes;
