import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { PencilLine, Plus, AlertCircle } from 'lucide-react';

interface CategoriaAPI {
  id: number;
  nombre: string;
}

interface ProveedorAPI {
  id: number;
  nombre: string;
}

interface ProductoAPI {
  id: number;
  nombre: string;
  sku: string;
  precio: number;
  costo: number;
  punto_reposicion: number;
  stock: number;
  categoria: string;
  proveedor: string;
}

/**
 * Productos - Gestión y Catálogo de Productos.
 * Permite listar todos los productos con sus detalles, y crear o editar registros.
 */
const Productos: React.FC = () => {
  const [productos, setProductos] = useState<ProductoAPI[]>([]);
  const [categorias, setCategorias] = useState<CategoriaAPI[]>([]);
  const [proveedores, setProveedores] = useState<ProveedorAPI[]>([]);
  const [loading, setLoading] = useState(true);

  // Estados del Formulario (Creación/Edición)
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nombre, setNombre] = useState('');
  const [sku, setSku] = useState('');
  const [precio, setPrecio] = useState('');
  const [costo, setCosto] = useState('');
  const [puntoReposicion, setPuntoReposicion] = useState('');
  const [categoria, setCategoria] = useState('');
  const [proveedor, setProveedor] = useState('');
  const [stockInicial, setStockInicial] = useState('0'); // Solo usado al crear

  const [formOpen, setFormOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchProductos = async () => {
    try {
      const response = await api.get('/productos/');
      setProductos(response.data.productos || []);
      setCategorias(response.data.categorias || []);
      setProveedores(response.data.proveedores || []);
    } catch (err) {
      console.error('Error al cargar productos:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProductos();
  }, []);

  const handleOpenCreate = () => {
    setEditingId(null);
    setNombre('');
    setSku('');
    setPrecio('0');
    setCosto('0');
    setPuntoReposicion('5');
    setCategoria(categorias[0]?.id.toString() || '');
    setProveedor(proveedores[0]?.id.toString() || '');
    setStockInicial('0');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (prod: ProductoAPI) => {
    setEditingId(prod.id);
    setNombre(prod.nombre);
    setSku(prod.sku);
    setPrecio(String(prod.precio));
    setCosto(String(prod.costo));
    setPuntoReposicion(String(prod.punto_reposicion));
    
    const catObj = categorias.find(c => c.nombre === prod.categoria);
    const provObj = proveedores.find(p => p.nombre === prod.proveedor);
    setCategoria(catObj?.id.toString() || '');
    setProveedor(provObj?.nombre.toString() || '');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const params = new URLSearchParams();
    params.append('nombreproducto', nombre);
    params.append('sku', sku);
    params.append('categoria', categoria);
    params.append('proveedor', proveedor);
    params.append('preciounitario', precio);
    params.append('costounitario', costo);
    params.append('puntoreposicion', puntoReposicion);

    try {
      if (editingId === null) {
        params.append('stockinicial', stockInicial);
        const response = await api.post('/productos/crear/', params, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });
        if (response.data.ok) {
          setFormOpen(false);
          fetchProductos();
        } else {
          setErrorMsg(response.data.error || 'Error al crear producto');
        }
      } else {
        const response = await api.post(`/productos/editar/${editingId}/`, params, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });
        if (response.data.ok) {
          setFormOpen(false);
          fetchProductos();
        } else {
          setErrorMsg(response.data.error || 'Error al editar producto');
        }
      }
    } catch (err: any) {
      console.error('Error al guardar producto:', err);
      setErrorMsg(err.response?.data?.error || 'Error de comunicación.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">Catálogo de Productos</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Crea y edita los productos de tu portafolio</p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="px-4 py-2 bg-gradient-to-r from-violet-500 to-amber-500 hover:from-violet-400 hover:to-amber-400 text-slate-950 font-bold rounded-xl transition-all flex items-center gap-2 text-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo Producto
        </button>
      </div>

      {formOpen && (
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl space-y-4 shadow-sm">
          <h3 className="text-slate-900 dark:text-white font-bold text-base">
            {editingId === null ? 'Añadir Nuevo Producto' : 'Editar Producto'}
          </h3>
          
          {errorMsg && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-lg text-xs flex gap-2 items-center">
              <AlertCircle className="w-4 h-4" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Nombre del Producto</label>
              <input
                type="text"
                value={nombre}
                onChange={e => setNombre(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Código SKU</label>
              <input
                type="text"
                value={sku}
                onChange={e => setSku(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Categoría</label>
              <select
                value={categoria}
                onChange={e => setCategoria(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              >
                {categorias.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Proveedor</label>
              <select
                value={proveedor}
                onChange={e => setProveedor(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              >
                {proveedores.map(p => (
                  <option key={p.id} value={editingId === null ? p.id : p.nombre}>{p.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Precio Unitario ($)</label>
              <input
                type="number"
                value={precio}
                onChange={e => setPrecio(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Costo Unitario ($)</label>
              <input
                type="number"
                value={costo}
                onChange={e => setCosto(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Punto de Reposición</label>
              <input
                type="number"
                value={puntoReposicion}
                onChange={e => setPuntoReposicion(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              />
            </div>
            {editingId === null && (
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-1">Stock Inicial</label>
                <input
                  type="number"
                  value={stockInicial}
                  onChange={e => setStockInicial(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                  required
                />
              </div>
            )}
            <div className="md:col-span-2 flex gap-3 pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-450 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg transition-colors cursor-pointer"
              >
                Guardar Producto
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="text-slate-500 dark:text-slate-400 text-sm">Cargando catálogo...</div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
              <tr>
                <th className="p-4">SKU</th>
                <th className="p-4">Producto</th>
                <th className="p-4">Categoría</th>
                <th className="p-4">Proveedor</th>
                <th className="p-4">Costo / Venta</th>
                <th className="p-4 text-center">Mínimo Stock</th>
                <th className="p-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {productos.map(p => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                  <td className="p-4 font-mono text-xs text-slate-400 dark:text-slate-500">{p.sku}</td>
                  <td className="p-4 font-semibold text-slate-900 dark:text-white">{p.nombre}</td>
                  <td className="p-4 text-xs text-slate-500 dark:text-slate-400">{p.categoria}</td>
                  <td className="p-4 text-xs text-slate-500 dark:text-slate-400">{p.proveedor}</td>
                  <td className="p-4">
                    <span className="text-xs text-slate-400 dark:text-slate-500 block">Costo: ${p.costo.toLocaleString('es-CL')}</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold block">${p.precio.toLocaleString('es-CL')}</span>
                  </td>
                  <td className="p-4 text-center text-xs">{p.punto_reposicion} uds</td>
                  <td className="p-4 text-center">
                    <button
                      onClick={() => handleOpenEdit(p)}
                      className="p-1.5 bg-slate-105 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
                    >
                      <PencilLine className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Productos;
