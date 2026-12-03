import React from 'react';
import { Database, BrainCircuit, PieChart } from 'lucide-react';

const Soluciones: React.FC = () => {
  return (
    <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" id="soluciones">
      <div className="text-center mb-16 space-y-3">
        <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">Software de Control con IA</h2>
        <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto text-sm">
          Resolvemos los dolores reales de la gestión manual y las planillas propensas a errores.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Card 1 */}
        <div className="p-8 bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col gap-4 hover:border-violet-500/20 transition-all group shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-violet-500/10 flex items-center justify-center text-violet-600 dark:text-violet-400 group-hover:bg-gradient-to-r group-hover:from-violet-500 group-hover:to-amber-500 group-hover:text-slate-950 transition-all">
            <Database className="w-6 h-6" />
          </div>
          <h4 className="text-lg font-bold text-slate-900 dark:text-white">Gestión Centralizada</h4>
          <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">
            Inventario y ventas en una base de datos <strong>SQL</strong> robusta (PostgreSQL). Evita errores de descentralización y archivos duplicados.
          </p>
        </div>

        {/* Card 2 */}
        <div className="p-8 bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col gap-4 hover:border-violet-500/20 transition-all group shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-violet-500/10 flex items-center justify-center text-violet-600 dark:text-violet-400 group-hover:bg-gradient-to-r group-hover:from-violet-500 group-hover:to-amber-500 group-hover:text-slate-950 transition-all">
            <BrainCircuit className="w-6 h-6" />
          </div>
          <h4 className="text-lg font-bold text-slate-900 dark:text-white">IA Predictiva</h4>
          <p className="text-slate-500 dark:text-slate-400 text-xs leading-relaxed">
            Integramos <strong>Gemini AI</strong> para analizar tendencias y generar alertas de stock, evitando pérdidas por quiebres o sobrestock.
          </p>
        </div>

        {/* Card 3 */}
        <div className="p-8 bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col gap-4 hover:border-violet-500/20 transition-all group shadow-sm">
          <div className="w-12 h-12 rounded-xl bg-violet-500/10 flex items-center justify-center text-violet-600 dark:text-violet-400 group-hover:bg-gradient-to-r group-hover:from-violet-500 group-hover:to-amber-500 group-hover:text-slate-950 transition-all">
            <PieChart className="w-6 h-6" />
          </div>
          <h4 className="text-lg font-bold text-slate-900 dark:text-white">Dashboard Metabase</h4>
          <p className="text-slate-550 dark:text-slate-400 text-xs leading-relaxed">
            Visualización de datos en tiempo real. Gráficos interactivos de ventas totales y productos más vendidos sin recargar Excels manuales.
          </p>
        </div>
      </div>
    </section>
  );
};

export default Soluciones;
