import React from 'react';
import Hero from './Hero';
import Soluciones from './Soluciones';
import Evolucion from './Evolucion';
import Equipo from './Equipo';
import Contacto from './Contacto';

/**
 * LandingHome - Página de inicio (Landing Page) oficial de ClickBot.
 * Orquesta los subcomponentes del landing ubicados en la misma carpeta en español
 * (Hero, Soluciones, Evolucion, Equipo, Contacto).
 */
const LandingHome: React.FC = () => {
  return (
    <div className="bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-violet-600 selection:text-white transition-colors duration-250">
      <Hero />
      <Soluciones />
      <Evolucion />
      <TeamWrapper />
      <Contacto />
    </div>
  );
};

// Pequeño wrapper para evitar conflictos de nombres con Equipo
const TeamWrapper: React.FC = () => {
  return <Equipo />;
};

export default LandingHome;
