import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { TrendingUp, ShoppingBag, Box, Brain, AlertTriangle, ShieldCheck, X } from 'lucide-react';

interface ProductoAPI {
  id: number;
  nombre: string;
  sku: string;
}

interface PrediccionData {
  producto_id: number;
  nombre_producto: string;
  labels: string[];
  yhat_values: number[];
  prediccion_demanda_30_dias_total: number;
}

interface RecomendacionData {
  stock_actual: number;
  punto_reposicion: number;
  ventas_esperadas_mes: number;
  recomendacion: {
    necesidad_reponer: boolean;
    cantidad_a_pedir: number;
    stock_recomendado_ideal: number;
    mensaje: string;
  };
}

interface InventarioAlertaItem {
  id: number;
  nombre: string;
  sku: string;
  stock: number;
  punto_reposicion: number;
}

/**
 * Inicio - Vista analítica principal de la plataforma ClickBot.
 * Carga KPIs del mes y la predicción de demanda de Prophet con recomendaciones de stock.
 * Muestra una alerta popup al iniciar si existen productos con stock crítico (bajo el punto de reposición).
 */
const Inicio: React.FC = () => {
  const navigate = useNavigate();

  // KPIs
  const [kpiVentas, setKpiVentas] = useState<number>(0);
  const [kpiOrdenes, setKpiOrdenes] = useState<number>(0);
  const [kpiProductos, setKpiProductos] = useState<number>(0);
  const [loadingKPIs, setLoadingKPIs] = useState(true);

  // Selector e IA
  const [productos, setProductos] = useState<ProductoAPI[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [loadingPred, setLoadingPred] = useState(false);
  const [errorPred, setErrorPred] = useState<string | null>(null);
  const [predData, setPredData] = useState<PrediccionData | null>(null);
  const [recData, setRecData] = useState<RecomendacionData | null>(null);

  // Alerta de Stock Bajo (Popup Inicial)
  const [lowStockItems, setLowStockItems] = useState<InventarioAlertaItem[]>([]);
  const [showLowStockModal, setShowLowStockModal] = useState(false);

  useEffect(() => {
    const fetchBaseData = async () => {
      const now = new Date();
      const monthQuery = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      // 1. Obtener KPIs individualmente para resiliencia
      try {
        const resVentas = await api.get(`/api/dashboard/kpi_ventas_mes/?month=${monthQuery}`);
        setKpiVentas(resVentas.data.total_ventas_mes || 0);
      } catch (e) {
        console.warn('Error al cargar KPI ventas:', e);
      }

      try {
        const resOrdenes = await api.get(`/api/dashboard/kpi_numero_ventas_mes/?month=${monthQuery}`);
        setKpiOrdenes(resOrdenes.data.numero_ventas_mes || 0);
      } catch (e) {
        console.warn('Error al cargar KPI órdenes:', e);
      }

      try {
        const resProductos = await api.get(`/api/dashboard/kpi_total_productos/`);
        setKpiProductos(resProductos.data.total_productos || 0);
      } catch (e) {
        console.warn('Error al cargar KPI productos:', e);
      }

      try {
        const resCat = await api.get('/productos/');
        setProductos(resCat.data.productos || []);
      } catch (e) {
        console.error('Error al cargar catálogo de productos para el predictor:', e);
      }

      // 2. Verificar alertas de stock crítico al iniciar sesión (una vez por sesión de pestaña)
      try {
        const resInv = await api.get('/inventario/');
        const lowItems = (resInv.data.inventario || []).filter(
          (item: any) => item.stock <= item.punto_reposicion
        );
        if (lowItems.length > 0 && !sessionStorage.getItem('low_stock_notified')) {
          setLowStockItems(lowItems);
          setShowLowStockModal(true);
          sessionStorage.setItem('low_stock_notified', 'true');
        }
      } catch (e) {
        console.warn('Error al verificar alertas de stock:', e);
      }

      setLoadingKPIs(false);
    };

    fetchBaseData();
  }, []);

  const handleProductChange = async (prodId: string) => {
    setSelectedProductId(prodId);
    if (!prodId) {
      setPredData(null);
      setRecData(null);
      return;
    }

    setLoadingPred(true);
    setErrorPred(null);
    setPredData(null);
    setRecData(null);

    try {
      const resPredict = await api.get(`/api/predict/product/${prodId}/`);
      const resRec = await api.get(`/api/recomendacion-stock/${prodId}/`);

      setPredData(resPredict.data);
      setRecData(resRec.data);
    } catch (err: any) {
      console.error('Error al calcular predicciones:', err);
      setErrorPred(err.response?.data?.error || 'No hay suficientes datos de ventas para generar la predicción de demanda de este producto.');
    } finally {
      setLoadingPred(false);
    }
  };

  return (
    <div className="space-y-8 text-slate-900 dark:text-slate-100">
      <div>
        <h1 className="text-3xl font-black text-slate-900 dark:text-white">Inicio</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Analítica comercial y estimación de stock con IA</p>
      </div>

      {loadingKPIs ? (
        <div className="text-slate-550 dark:text-slate-400 text-sm">Cargando métricas...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-between shadow-sm">
              <div>
                <h3 className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
                  Ventas del Mes
                </h3>
                <p className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-violet-600 to-amber-500 dark:from-violet-400 dark:to-amber-400">
                  ${kpiVentas.toLocaleString('es-CL')}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-violet-600/10 dark:bg-violet-500/10 flex items-center justify-center text-violet-600 dark:text-violet-400">
                <TrendingUp className="w-6 h-6" />
              </div>
            </div>

            <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-between shadow-sm">
              <div>
                <h3 className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
                  Órdenes Realizadas
                </h3>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {kpiOrdenes}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
                <ShoppingBag className="w-6 h-6" />
              </div>
            </div>

            <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex items-center justify-between shadow-sm">
              <div>
                <h3 className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
                  Modelos de Producto
                </h3>
                <p className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {kpiProductos}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                <Box className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Brain className="w-6 h-6 text-violet-600 dark:text-violet-400" />
                <div>
                  <h3 className="text-slate-900 dark:text-white font-bold text-base">Predicción de Demanda (Próximos 30 días)</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Algoritmo predictivo de stock para toma de decisiones</p>
                </div>
              </div>

              <div className="w-full sm:w-64">
                <select
                  value={selectedProductId}
                  onChange={e => handleProductChange(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 py-2 px-3 rounded-lg text-xs focus:outline-none focus:border-violet-500"
                >
                  <option value="">Selecciona un producto...</option>
                  {productos.map(p => (
                    <option key={p.id} value={p.id}>{p.nombre}</option>
                  ))}
                </select>
              </div>
            </div>

            {loadingPred && (
              <div className="text-slate-500 dark:text-slate-400 text-xs animate-pulse">
                Calculando predicción analítica en la base de datos...
              </div>
            )}

            {errorPred && (
              <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-450 rounded-xl text-xs flex gap-2.5 items-start max-w-xl">
                <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                <span>{errorPred}</span>
              </div>
            )}

            {predData && recData && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
                <div className="lg:col-span-1 space-y-4 text-xs">
                  <div className="p-4 bg-slate-50 dark:bg-slate-955 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <h5 className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">Ventas Esperadas (Mes)</h5>
                    <p className="text-2xl font-black text-violet-600 dark:text-violet-400">
                      {predData.prediccion_demanda_30_dias_total} unidades
                    </p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500">Demanda total estimada para los siguientes 30 días</p>
                  </div>

                  <div className={`p-4 rounded-xl border space-y-2 ${
                    recData.recomendacion.necesidad_reponer 
                      ? 'bg-rose-500/10 border-rose-200/20 text-rose-700 dark:text-rose-300' 
                      : 'bg-emerald-500/10 border-emerald-200/20 text-emerald-700 dark:text-emerald-400'
                  }`}>
                    <h5 className="font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                      {recData.recomendacion.necesidad_reponer ? (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5" /> Alerta de Abastecimiento
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5" /> Niveles de Stock Correctos
                        </>
                      )}
                    </h5>
                    <p className="leading-relaxed font-semibold">{recData.recomendacion.mensaje}</p>
                    <div className="pt-2 grid grid-cols-2 gap-2 text-[10px] border-t border-slate-200 dark:border-slate-800">
                      <div>
                        <span className="block text-slate-400 dark:text-slate-500">Stock Actual</span>
                        <span className="font-bold text-slate-800 dark:text-white text-xs">{recData.stock_actual} uds</span>
                      </div>
                      <div>
                        <span className="block text-slate-400 dark:text-slate-500">Stock Ideal Recomendado</span>
                        <span className="font-bold text-slate-800 dark:text-white text-xs">{recData.recomendacion.stock_recomendado_ideal} uds</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-2 p-4 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                  <div className="flex justify-between items-center mb-4">
                    <h5 className="font-bold text-slate-800 dark:text-slate-200 text-xs">Curva Proyectada de Demanda Diaria</h5>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">30 Puntos Temporales</span>
                  </div>
                  
                  <div className="h-44 w-full relative">
                    <svg className="w-full h-full" viewBox="0 0 300 100" preserveAspectRatio="none">
                      <polyline
                        fill="none"
                        stroke="#8B5CF6"
                        strokeWidth="2.5"
                        points={predData.yhat_values.map((v, i) => {
                          const x = (i / (predData.yhat_values.length - 1)) * 300;
                          const minVal = Math.min(...predData.yhat_values);
                          const maxVal = Math.max(...predData.yhat_values);
                          const range = maxVal - minVal || 1;
                          const y = 90 - ((v - minVal) / range) * 80;
                          return `${x},${y}`;
                        }).join(' ')}
                      />
                    </svg>
                    <div className="absolute bottom-0 left-0 right-0 flex justify-between text-[8px] text-slate-500 dark:text-slate-600 px-1 border-t border-slate-200 dark:border-slate-800 pt-1">
                      <span>Hoy</span>
                      <span>+15 días</span>
                      <span>+30 días</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {!predData && !loadingPred && !errorPred && (
              <div className="h-64 flex flex-col items-center justify-center border border-dashed border-slate-300 dark:border-slate-800 rounded-xl text-slate-500 dark:text-slate-400 text-xs">
                Selecciona un producto del selector superior para ver su predicción de demanda de stock.
              </div>
            )}
          </div>
        </>
      )}

      {/* --- POPUP MODAL: ALERTA DE STOCK BAJO AL INICIAR --- */}
      {showLowStockModal && lowStockItems.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200 text-xs text-slate-700 dark:text-slate-350">
            <button 
              onClick={() => setShowLowStockModal(false)}
              className="absolute top-4 right-4 p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            
            <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400 mb-4 border-b border-slate-100 dark:border-slate-800 pb-3">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="text-slate-900 dark:text-white font-extrabold text-base">Alerta de Abastecimiento Crítico</h3>
            </div>

            <p className="mb-4 text-slate-500 dark:text-slate-400">
              Detectamos que los siguientes productos se encuentran bajo el límite del punto de reposición. Recomendamos generar órdenes de compra al proveedor:
            </p>

            <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl mb-6">
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 border-b border-slate-200 dark:border-slate-800 font-bold uppercase text-[9px]">
                  <tr>
                    <th className="p-3">Producto</th>
                    <th className="p-3">SKU</th>
                    <th className="p-3 text-center">Stock Actual</th>
                    <th className="p-3 text-center">Límite Mínimo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 dark:divide-slate-800 text-[11px]">
                  {lowStockItems.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                      <td className="p-3 font-semibold text-slate-900 dark:text-white">{item.nombre}</td>
                      <td className="p-3 font-mono text-[10px] text-slate-400">{item.sku}</td>
                      <td className="p-3 text-center font-black text-rose-500">{item.stock} uds</td>
                      <td className="p-3 text-center text-slate-500">{item.punto_reposicion} uds</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
              <button 
                onClick={() => { setShowLowStockModal(false); navigate('/dashboard/inventario'); }}
                className="px-4 py-2 bg-gradient-to-r from-violet-650 to-amber-500 hover:from-violet-600 hover:to-amber-400 text-white font-bold rounded-lg cursor-pointer"
              >
                Ver en Inventario
              </button>
              <button 
                onClick={() => setShowLowStockModal(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-450 rounded-lg cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Inicio;
