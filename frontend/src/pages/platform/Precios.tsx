import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Search, DollarSign } from 'lucide-react';

interface ProductoAPI {
  id: number;
  nombre: string;
  sku: string;
  precio: number;
  categoria: string;
}

/**
 * Precios - Consulta de Precios de Venta.
 * Vista optimizada y restringida de solo lectura para empleados/vendedores.
 */
const Precios: React.FC = () => {
  const [productos, setProductos] = useState<ProductoAPI[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const fetchPrecios = async () => {
      try {
        const response = await api.get('/productos/');
        setProductos(response.data.productos || []);
      } catch (err) {
        console.error('Error al cargar lista de precios:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPrecios();
  }, []);

  const filtered = productos.filter(p => 
    p.nombre.toLowerCase().includes(search.toLowerCase()) ||
    p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-slate-900 dark:text-white">Consulta de Precios</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Listado de precios de venta vigentes en el local</p>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-12 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-violet-500 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none"
          placeholder="Buscar producto por SKU o nombre..."
        />
      </div>

      {loading ? (
        <div className="text-slate-500 dark:text-slate-400 text-sm">Cargando precios...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(p => (
            <div key={p.id} className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-between shadow-sm">
              <div className="space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">{p.nombre}</h4>
                <span className="text-xs text-slate-400 block font-mono">SKU: {p.sku}</span>
                <span className="inline-block text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-semibold">
                  {p.categoria}
                </span>
              </div>
              <div className="flex items-center text-emerald-600 dark:text-emerald-400">
                <DollarSign className="w-5 h-5" />
                <span className="text-2xl font-black">{p.precio.toLocaleString('es-CL')}</span>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full py-8 text-center text-slate-500 dark:text-slate-400 text-xs">
              No se encontraron productos coincidentes.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Precios;
