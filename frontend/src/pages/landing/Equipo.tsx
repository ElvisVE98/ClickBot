import React from 'react';

const Equipo: React.FC = () => {
  const miembros = [
    {
      iniciales: "CL",
      nombre: "Constanza Lizama",
      rol: "Frontend & UX",
      desc: "Especialista en diseño de interfaces adaptativas, experiencia de usuario y maquetación interactiva."
    },
    {
      iniciales: "NS",
      nombre: "Noel Sanabria",
      rol: "Arquitectura & Backend",
      desc: "Arquitecto de sistemas, encargado del diseño de base de datos SQL y lógica de negocio segura."
    },
    {
      iniciales: "EV",
      nombre: "Elvis Velásquez",
      rol: "Desarrollo & Análisis",
      desc: "Responsable del desarrollo de Prophet, analítica de datos e integración de inteligencia artificial."
    }
  ];

  return (
    <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" id="equipo">
      <div className="text-center mb-16 space-y-3">
        <span className="text-[10px] tracking-widest uppercase font-bold text-violet-500">¿Quiénes Somos?</span>
        <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">Equipo ClickBot</h2>
        <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto text-sm">
          Profesionales apasionados dedicados a transformar la gestión comercial con tecnología de vanguardia.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {miembros.map((m, idx) => (
          <div key={idx} className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center text-center gap-4 shadow-sm hover:border-violet-500/30 transition-all hover:scale-[1.02] duration-350">
            <div className="w-16 h-16 rounded-full bg-gradient-to-r from-violet-600 to-amber-500 flex items-center justify-center text-white font-extrabold text-lg shadow-md">
              {m.iniciales}
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">{m.nombre}</h4>
              <span className="text-[10px] text-violet-600 dark:text-violet-400 font-bold uppercase tracking-wider block mt-1">
                {m.rol}
              </span>
            </div>
            <p className="text-slate-500 dark:text-slate-400 text-[11px] leading-relaxed">
              {m.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};

export default Equipo;
