import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { PencilLine, Check, Search, AlertTriangle } from 'lucide-react';

interface InventarioItem {
  id: number;
  producto_id: number;
  nombre: string;
  sku: string;
  categoria: string;
  stock: number;
  punto_reposicion: number;
  ultima_actualizacion: string | null;
}

/**
 * Inventario - Administración de Stock e Inventario de productos.
 * Carga el stock actual, muestra alertas de stock crítico y expone el ajuste rápido de unidades.
 */
const Inventario: React.FC = () => {
  const [items, setItems] = useState<InventarioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newStock, setNewStock] = useState<string>('');
  const [search, setSearch] = useState('');

  const fetchInventario = async () => {
    try {
      const response = await api.get('/inventario/');
      setItems(response.data.inventario || []);
    } catch (err) {
      console.error('Error al cargar inventario:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventario();
  }, []);

  const handleStartEdit = (item: InventarioItem) => {
    setEditingId(item.id);
    setNewStock(String(item.stock));
  };

  const handleSaveStock = async (id: number) => {
    const stockVal = parseInt(newStock);
    if (isNaN(stockVal) || stockVal < 0) return;

    try {
      const response = await api.post(`/api/inventario/ajustar_stock/${id}/`, {
        stock: stockVal,
      });

      if (response.data.success) {
        setItems(items.map(item => 
          item.id === id ? { ...item, stock: stockVal, ultima_actualizacion: new Date().toISOString() } : item
        ));
        setEditingId(null);
      }
    } catch (err) {
      console.error('Error al actualizar stock:', err);
    }
  };

  const filtered = items.filter(item => 
    item.nombre.toLowerCase().includes(search.toLowerCase()) ||
    item.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">Inventario de Stock</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Verifica límites y ajusta cantidades de almacén en tiempo real</p>
        </div>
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
        <div className="text-slate-550 dark:text-slate-400 text-sm">Cargando inventario...</div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-slate-600 dark:text-slate-300 border-collapse">
            <thead className="bg-slate-550 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
              <tr>
                <th className="p-4">SKU</th>
                <th className="p-4">Producto</th>
                <th className="p-4">Categoría</th>
                <th className="p-4 text-center">Punto de Reposición</th>
                <th className="p-4 text-center">Unidades Disponibles</th>
                <th className="p-4">Última Actualización</th>
                <th className="p-4 text-center">Ajustar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filtered.map(item => {
                const isStockLow = item.stock <= item.punto_reposicion;
                return (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                    <td className="p-4 font-mono text-xs text-slate-400 dark:text-slate-500">{item.sku}</td>
                    <td className="p-4 font-semibold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-2">
                        {item.nombre}
                        {isStockLow && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                            <AlertTriangle className="w-3 h-3" /> Bajo Stock
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-slate-500 dark:text-slate-400 text-xs">{item.categoria}</td>
                    <td className="p-4 text-center text-slate-500 dark:text-slate-400 font-medium">{item.punto_reposicion} uds</td>
                    <td className="p-4 text-center font-bold">
                      {editingId === item.id ? (
                        <input
                          type="number"
                          value={newStock}
                          onChange={e => setNewStock(e.target.value)}
                          className="w-20 px-2 py-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-center text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 text-xs"
                          min="0"
                        />
                      ) : (
                        <span className={isStockLow ? 'text-rose-505 font-black text-sm' : 'text-emerald-600 dark:text-emerald-400'}>
                          {item.stock}
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-slate-500 dark:text-slate-500 text-xs">
                      {item.ultima_actualizacion 
                        ? new Date(item.ultima_actualizacion).toLocaleString('es-CL') 
                        : 'N/A'}
                    </td>
                    <td className="p-4 text-center">
                      {editingId === item.id ? (
                        <button
                          onClick={() => handleSaveStock(item.id)}
                          className="p-1.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-400 hover:text-slate-950 dark:hover:text-slate-950 rounded-lg transition-colors cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          onClick={() => handleStartEdit(item)}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
                        >
                          <PencilLine className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    No se encontraron productos coincidentes en el inventario.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Inventario;
