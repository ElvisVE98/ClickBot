import React from 'react';
import { XCircle, CheckCircle, FileSpreadsheet, Zap } from 'lucide-react';

const Evolucion: React.FC = () => {
  const comparativas = [
    {
      criterio: "Almacenamiento de Datos",
      excel: "Archivos locales duplicados, dispersos y propensos a borrarse.",
      clickbot: "Base de datos SQL segura y centralizada en Supabase con backups."
    },
    {
      criterio: "Predicción de Ventas",
      excel: "Cálculos manuales complejos basados en especulaciones.",
      clickbot: "Cálculo matemático automático con IA Prophet a 30 días."
    },
    {
      criterio: "Control de Abastecimiento",
      excel: "Te enteras de que no hay stock solo cuando el cliente va a comprar.",
      clickbot: "Alertas automáticas de Bajo Stock según puntos de reposición."
    },
    {
      criterio: "Consultas de Negocio",
      excel: "Armar tablas dinámicas complejas durante horas cada mes.",
      clickbot: "Hablar en lenguaje natural con Gemini AI y obtener respuestas al segundo."
    }
  ];

  return (
    <section className="py-20 bg-slate-100 dark:bg-slate-900/20 transition-colors" id="transformacion">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center mb-16 space-y-3">
          <span className="text-[10px] tracking-widest uppercase font-bold text-violet-500">Transformación Digital</span>
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">Dile Adiós a las Planillas Manuales</h2>
          <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto text-sm">
            Compara cómo evoluciona la administración de tu local de Excel a la inteligencia comercial de ClickBot.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-5xl mx-auto">
          
          {/* Tarjeta Excel (Caos) */}
          <div className="p-8 bg-white dark:bg-slate-900 border border-red-200 dark:border-red-950/40 rounded-2xl shadow-sm space-y-6">
            <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="w-10 h-10 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-500">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">El Caos de Excel</h3>
                <span className="text-[9px] font-bold text-rose-500 uppercase">Gestión Tradicional</span>
              </div>
            </div>

            <ul className="space-y-4 text-xs text-slate-600 dark:text-slate-400">
              {comparativas.map((c, i) => (
                <li key={i} className="flex gap-3 items-start">
                  <XCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-900 dark:text-slate-300 block mb-0.5">{c.criterio}</span>
                    <p className="leading-relaxed">{c.excel}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Tarjeta ClickBot (Evolución) */}
          <div className="p-8 bg-gradient-to-b from-white to-slate-50 dark:from-slate-900 dark:to-slate-950 border border-violet-500/20 dark:border-violet-500/30 rounded-2xl shadow-lg shadow-violet-500/5 space-y-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-violet-600/10 rounded-full blur-2xl"></div>
            
            <div className="flex items-center gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center text-violet-500">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">La Eficiencia de ClickBot</h3>
                <span className="text-[9px] font-bold text-violet-500 uppercase">Gestión Inteligente</span>
              </div>
            </div>

            <ul className="space-y-4 text-xs text-slate-600 dark:text-slate-350">
              {comparativas.map((c, i) => (
                <li key={i} className="flex gap-3 items-start">
                  <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-900 dark:text-slate-100 block mb-0.5">{c.criterio}</span>
                    <p className="leading-relaxed">{c.clickbot}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </div>
    </section>
  );
};

export default Evolucion;
