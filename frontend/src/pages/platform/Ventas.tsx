import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Search, ShoppingCart, Trash2, Plus, Minus, CheckCircle, Eye, X } from 'lucide-react';

interface ProductoAPI {
  id: number;
  nombre: string;
  sku: string;
  precio: number;
  stock: number;
  categoria: string;
}

interface CartItem {
  producto: ProductoAPI;
  cantidad: number;
}

interface VentaReciente {
  id: number;
  fecha: string;
  metodo: string;
  total: number;
}

interface DetalleVentaModal {
  id: number;
  fecha: string;
  metodo: string;
  subtotal: number;
  iva: number;
  total: number;
  productos: {
    producto: string;
    sku: string;
    cantidad: number;
    precio: number;
    subtotal: number;
  }[];
}

/**
 * Ventas - Módulo de Punto de Ventas (POS) interactivo.
 * Permite registrar ventas, visualizar el historial de ventas recientes y consultar detalles de ventas.
 */
const Ventas: React.FC = () => {
  const [productos, setProductos] = useState<ProductoAPI[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [ventasRecientes, setVentasRecientes] = useState<VentaReciente[]>([]);
  const [selectedVenta, setSelectedVenta] = useState<DetalleVentaModal | null>(null);

  const fetchProductosYVentas = async () => {
    try {
      const [resProd, resVentas] = await Promise.all([
        api.get('/productos/'),
        api.get('/api/ventas/recientes/')
      ]);
      setProductos(resProd.data.productos || []);
      setVentasRecientes(resVentas.data.ventas || []);
    } catch (err) {
      console.error('Error al cargar datos del POS:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProductosYVentas();
  }, []);

  const addToCart = (prod: ProductoAPI) => {
    const existing = cart.find(item => item.producto.id === prod.id);
    if (existing) {
      if (existing.cantidad >= prod.stock) return;
      setCart(cart.map(item => 
        item.producto.id === prod.id ? { ...item, cantidad: item.cantidad + 1 } : item
      ));
    } else {
      if (prod.stock <= 0) return;
      setCart([...cart, { producto: prod, cantidad: 1 }]);
    }
  };

  const removeFromCart = (id: number) => {
    setCart(cart.filter(item => item.producto.id !== id));
  };

  const updateCantidad = (id: number, delta: number) => {
    setCart(cart.map(item => {
      if (item.producto.id === id) {
        const nuevaCant = item.cantidad + delta;
        if (nuevaCant <= 0 || nuevaCant > item.producto.stock) return item;
        return { ...item, cantidad: nuevaCant };
      }
      return item;
    }));
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.producto.precio * item.cantidad), 0);
  const iva = subtotal * 0.19;
  const total = subtotal + iva;

  const handleGuardarVenta = async () => {
    if (cart.length === 0) return;
    try {
      const now = new Date();
      const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      const ventasPayload = cart.map(item => ({
        fecha: formattedDate,
        metodo: metodoPago,
        productoId: item.producto.id,
        cantidad: item.cantidad,
        precio: item.producto.precio,
        total: item.producto.precio * item.cantidad
      }));

      const response = await api.post('/api/ventas/guardar/', {
        ventas: ventasPayload
      });

      if (response.data.success) {
        setSuccessMsg(`¡Venta #${response.data.venta.id} guardada con éxito!`);
        setCart([]);
        fetchProductosYVentas();
        setTimeout(() => setSuccessMsg(null), 4000);
      }
    } catch (err) {
      console.error('Error al guardar venta:', err);
      alert('Error al procesar la venta. Revisa los datos.');
    }
  };

  const handleVerDetalles = async (id: number) => {
    try {
      const response = await api.get(`/api/ventas/detalle/${id}/`);
      if (response.data.success) {
        setSelectedVenta(response.data.venta);
      }
    } catch (err) {
      console.error('Error al cargar detalles de la venta:', err);
    }
  };

  const filtered = productos.filter(p => 
    p.nombre.toLowerCase().includes(search.toLowerCase()) ||
    p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8 text-slate-900 dark:text-slate-100">
      <div>
        <h1 className="text-3xl font-black text-slate-900 dark:text-white">Punto de Ventas (POS)</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Registra y administra operaciones de venta rápida</p>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center gap-2 text-sm shadow-sm">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="text-slate-500 dark:text-slate-400 text-sm">Cargando POS...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-2 space-y-6">
            <div className="relative">
              <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-violet-500 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none"
                placeholder="Escribe SKU o nombre de producto..."
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[380px] overflow-y-auto pr-2">
              {filtered.map(p => (
                <div key={p.id} className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex justify-between items-center hover:border-slate-300 dark:hover:border-slate-700 transition-colors shadow-sm">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-xs truncate max-w-[150px]">{p.nombre}</h4>
                    <span className="text-[10px] text-slate-400 block">SKU: {p.sku} | Cat: {p.categoria}</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-sm block mt-1">
                      ${p.precio.toLocaleString('es-CL')}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className={`text-[10px] block mb-2 ${p.stock > 0 ? 'text-slate-500 dark:text-slate-400' : 'text-rose-500 font-bold'}`}>
                      {p.stock > 0 ? `Stock: ${p.stock}` : 'Agotado'}
                    </span>
                    <button
                      onClick={() => addToCart(p)}
                      disabled={p.stock <= 0}
                      className="px-3 py-1 bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-100 disabled:dark:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-slate-950 text-[10px] font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      Agregar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col h-[460px] shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <ShoppingCart className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-slate-900 dark:text-white font-bold text-sm">Resumen de Venta</h3>
            </div>

            <div className="flex-grow overflow-y-auto space-y-2 pr-1">
              {cart.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400 dark:text-slate-500 text-xs border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  Selecciona productos para registrar.
                </div>
              ) : (
                cart.map(item => (
                  <div key={item.producto.id} className="flex justify-between items-center p-2.5 bg-slate-50 dark:bg-slate-955 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="max-w-[120px]">
                      <h5 className="font-bold text-slate-900 dark:text-white text-xs truncate">{item.producto.nombre}</h5>
                      <span className="text-emerald-600 dark:text-emerald-400 text-xs">${(item.producto.precio * item.cantidad).toLocaleString('es-CL')}</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800">
                      <button onClick={() => updateCantidad(item.producto.id, -1)} className="text-slate-500 hover:text-slate-800 dark:hover:text-white">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-bold text-slate-900 dark:text-white w-4 text-center">{item.cantidad}</span>
                      <button onClick={() => updateCantidad(item.producto.id, 1)} className="text-slate-500 hover:text-slate-800 dark:hover:text-white">
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <button onClick={() => removeFromCart(item.producto.id)} className="text-slate-400 hover:text-rose-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>Neto:</span>
                  <span>${subtotal.toLocaleString('es-CL')}</span>
                </div>
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>IVA (19%):</span>
                  <span>${iva.toLocaleString('es-CL')}</span>
                </div>
                <div className="flex justify-between font-bold text-xs text-slate-900 dark:text-white">
                  <span>Total:</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">${total.toLocaleString('es-CL')}</span>
                </div>
                <div className="flex gap-2">
                  <select
                    value={metodoPago}
                    onChange={e => setMetodoPago(e.target.value)}
                    className="flex-grow bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 py-1.5 px-3 rounded-lg text-xs text-slate-700 dark:text-white focus:outline-none"
                  >
                    <option value="efectivo">Efectivo</option>
                    <option value="debito">Débito</option>
                    <option value="credito">Crédito</option>
                    <option value="transferencia">Transferencia</option>
                  </select>
                  <button
                    onClick={handleGuardarVenta}
                    className="px-4 py-2 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold rounded-lg text-xs cursor-pointer"
                  >
                    Guardar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <h3 className="text-slate-900 dark:text-white font-bold text-sm mb-4">Ventas Recientes</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="p-3">ID Venta</th>
                <th className="p-3">Fecha</th>
                <th className="p-3">Método</th>
                <th className="p-3">Total</th>
                <th className="p-3 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {ventasRecientes.map(v => (
                <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                  <td className="p-3 font-bold text-slate-950 dark:text-white">#{v.id}</td>
                  <td className="p-3">{v.fecha}</td>
                  <td className="p-3 capitalize">{v.metodo}</td>
                  <td className="p-3 text-emerald-600 dark:text-emerald-400 font-semibold">${v.total.toLocaleString('es-CL')}</td>
                  <td className="p-3 text-center">
                    <button
                      onClick={() => handleVerDetalles(v.id)}
                      className="p-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {ventasRecientes.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-slate-500">
                    No se registran ventas recientes hoy.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedVenta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 relative">
            <button 
              onClick={() => setSelectedVenta(null)}
              className="absolute top-4 right-4 p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-slate-500 hover:text-slate-850 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-slate-900 dark:text-white font-bold text-base mb-4">Detalle de Venta #{selectedVenta.id}</h3>
            
            <div className="grid grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-400 mb-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <span className="block text-[10px] uppercase text-slate-450 dark:text-slate-400">Fecha</span>
                <span className="font-semibold text-slate-900 dark:text-white">{selectedVenta.fecha}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-450 dark:text-slate-400">Método de Pago</span>
                <span className="font-semibold text-slate-900 dark:text-white capitalize">{selectedVenta.metodo}</span>
              </div>
            </div>

            <div className="space-y-2 mb-6">
              <h4 className="font-bold text-slate-900 dark:text-white text-xs">Productos</h4>
              <div className="max-h-40 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800 font-bold uppercase text-[9px]">
                    <tr>
                      <th className="p-2">Producto</th>
                      <th className="p-2">SKU</th>
                      <th className="p-2 text-center">Cant</th>
                      <th className="p-2">Precio</th>
                      <th className="p-2">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-[11px] text-slate-700 dark:text-slate-300">
                    {selectedVenta.productos.map((p, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-semibold text-slate-900 dark:text-white truncate max-w-[120px]">{p.producto}</td>
                        <td className="p-2 font-mono text-[10px] text-slate-400">{p.sku}</td>
                        <td className="p-2 text-center">{p.cantidad}</td>
                        <td className="p-2">${p.precio.toLocaleString('es-CL')}</td>
                        <td className="p-2 font-bold">${p.subtotal.toLocaleString('es-CL')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-right border-t border-slate-200 dark:border-slate-800 pt-4">
              <div className="flex justify-between max-w-xs ml-auto text-slate-500">
                <span>Neto (Subtotal):</span>
                <span>${selectedVenta.subtotal.toLocaleString('es-CL')}</span>
              </div>
              <div className="flex justify-between max-w-xs ml-auto text-slate-500">
                <span>IVA (19%):</span>
                <span>${selectedVenta.iva.toLocaleString('es-CL')}</span>
              </div>
              <div className="flex justify-between max-w-xs ml-auto font-bold text-sm text-slate-900 dark:text-white">
                <span>Total Venta:</span>
                <span className="text-emerald-600 dark:text-emerald-400">${selectedVenta.total.toLocaleString('es-CL')}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Ventas;
