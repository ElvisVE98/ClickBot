

document.addEventListener('DOMContentLoaded', function() {
    
  // Registrar plugins que ya se cargan en inicio.html
  if (window.ChartDataLabels) {
      Chart.register(window.ChartDataLabels);
      Chart.defaults.set('plugins.datalabels', { display: false });
  }

 
  const formatearPeso = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('es-CL');
  const pad2 = n => String(n).padStart(2, '0');
  
  function getTodayDateString() {
      const d = new Date();
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; 
  }
  
  function getTodayMonthString() {
      const d = new Date();
    
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-01`;
  }

  function buildUrl(path, params) {
      const url = new URL(path, window.location.origin);
      Object.entries(params || {}).forEach(([k, v]) => {
          
          if (v !== undefined && v !== null && v !== '') {
              url.searchParams.set(k, v);
          }
      });
      return url.pathname + (url.search || '');
  }


  let currentFilterMode = 'dia'; 

  // --- DOM ---
  const btnFilterDia = document.getElementById('btn-filter-dia');
  const btnFilterMes = document.getElementById('btn-filter-mes');
  const diaSel = document.getElementById('admin-dia-selector');
  const mesSel = document.getElementById('admin-mes-selector');

  const kpiTitle1 = document.getElementById('kpi-title-1');
  const kpiTitle2 = document.getElementById('kpi-title-2');
  const kpiTitle3 = document.getElementById('kpi-title-3');
  const kpiValue1 = document.getElementById('kpi-total-ventas');
  const kpiValue2 = document.getElementById('kpi-numero-ventas');
  const kpiValue3 = document.getElementById('kpi-top-producto');

  const chartTitle1 = document.getElementById('chart-title-1');
  const chartTitle2 = document.getElementById('chart-title-2');
  const chartVentasCanvas = document.getElementById('ventas-seis-meses-chart');
  const chartTopProductosCanvas = document.getElementById('top-productos-chart');

  let chartVentasInstance = null;
  let chartTopProductosInstance = null;


  async function fetchData(url) {
      try {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`Error de red: ${response.status}`);
          return await response.json();
      } catch (error) {
          console.error(`Error al cargar datos desde ${url}:`, error);
          
          return null;
      }
  }


  async function cargarKpisPorDia(dia) {
      if (!kpiValue1 || !kpiValue2 || !kpiValue3) return;
      kpiTitle1.textContent = 'Total Ventas Día (Bruto)';
      kpiTitle2.textContent = 'N° Ventas Día';
      kpiTitle3.textContent = 'Producto Estrella del Día';
      kpiValue1.textContent = '...';
      kpiValue2.textContent = '...';
      kpiValue3.textContent = '...';

      const [ventasData, numData, topData] = await Promise.all([
          fetchData(buildUrl('/api/admin/kpi_ventas_dia/', { dia: dia })),
          fetchData(buildUrl('/api/admin/kpi_numero_ventas_dia/', { dia: dia })),
          fetchData(buildUrl('/api/admin/kpi_top_producto_dia/', { dia: dia }))
      ]);

      kpiValue1.textContent = ventasData ? formatearPeso(ventasData.total_ventas_dia) : '$0';
      kpiValue2.textContent = numData ? numData.numero_ventas_dia : '0';
      kpiValue3.textContent = topData ? topData.top_producto_dia : 'N/A';
  }

  // --- Funciones de Actualización (Modo MES) ---
  async function cargarKpisPorMes(mes) { 
      if (!kpiValue1 || !kpiValue2 || !kpiValue3) return;
      
      
      const mesApi = mes.substring(0, 7); 

      kpiTitle1.textContent = 'Total Ventas Mes (Bruto)';
      kpiTitle2.textContent = 'N° Ventas Mes';
      kpiTitle3.textContent = 'Producto Estrella del Mes';
      kpiValue1.textContent = '...';
      kpiValue2.textContent = '...';
      kpiValue3.textContent = '...';

      const [ventasData, numData, topData] = await Promise.all([
          fetchData(buildUrl('/api/dashboard/kpi_ventas_mes/', { month: mesApi })),
          fetchData(buildUrl('/api/dashboard/kpi_numero_ventas_mes/', { month: mesApi })),
          fetchData(buildUrl('/api/dashboard/kpi_top_producto_mes/', { month: mesApi }))
      ]);

      kpiValue1.textContent = ventasData ? formatearPeso(ventasData.total_ventas_mes) : '$0';
      kpiValue2.textContent = numData ? numData.numero_ventas_mes : '0';
      kpiValue3.textContent = topData ? topData.top_producto_mes : 'N/A';
  }

  // --- Función para Cargar GRÁFICOS (siempre por mes) ---
  async function cargarGraficos(mes) { 
      
      
      const mesApi = mes.substring(0, 7); 

      if (chartTitle1) chartTitle1.textContent = `Ventas del Mes`;
      if (chartTitle2) chartTitle2.textContent = `Productos Más Vendidos (Mes)`;

      // Gráfico de Ventas del Mes (Barras)
      if (chartVentasCanvas) {
          const urlVentasMes = buildUrl('/api/dashboard/grafico_ventas_meses/', { month: mesApi });
          const data = await fetchData(urlVentasMes);
          if (data && data.labels && data.data) {
              if (chartVentasInstance) chartVentasInstance.destroy();
              chartVentasInstance = new Chart(chartVentasCanvas, {
                  type: 'bar',
                  data: {
                      labels: data.labels,
                      datasets: [{
                          label: 'Total de Ventas',
                          data: data.data,
                          backgroundColor: 'rgba(124, 58, 237, 1)',
                          borderColor: 'rgba(124, 58, 237, 1)',
                          borderWidth: 1,
                          borderRadius: 4
                      }]
                  },
                  options: {
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                          legend: { display: true, position: 'top', align: 'end' }
                      },
                      scales: { y: { beginAtZero: true } }
                  }
              });
          } else {
               if (chartVentasInstance) chartVentasInstance.destroy();
          }
      }

      // Gráfico de Top Productos (Barras Horizontales)
      if (chartTopProductosCanvas) {
          const urlTopProductos = buildUrl('/api/dashboard/grafico_top_productos/', { month: mesApi });
          const data = await fetchData(urlTopProductos);
          if (data && data.labels && data.data) {
              if (chartTopProductosInstance) chartTopProductosInstance.destroy();
              chartTopProductosInstance = new Chart(chartTopProductosCanvas, {
                  type: 'bar',
                  data: {
                      labels: data.labels,
                      datasets: [{
                          label: 'Cantidad Vendida',
                          data: data.data,
                          backgroundColor: [
                              'rgba(124, 58, 237, 0.7)',
                              'rgba(59, 130, 246, 0.7)',
                              'rgba(16, 185, 129, 0.7)',
                              'rgba(245, 158, 11, 0.7)',
              'rgba(239, 68, 68, 0.7)'
                          ],
                      }]
                  },
                  options: {
                      indexAxis: 'y',
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } }
                  }
              });
          } else {
              if (chartTopProductosInstance) chartTopProductosInstance.destroy();
          }
      }
  }

  // --- Función Principal de Control ---
  function actualizarDashboard() {
      if (currentFilterMode === 'dia') {
          const diaSeleccionado = diaSel.value; 
          if (!diaSeleccionado) return;
          const mesCorrespondiente = diaSeleccionado.substring(0, 7) + '-01'; 
          
          cargarKpisPorDia(diaSeleccionado);
          cargarGraficos(mesCorrespondiente); 
          
      } else if (currentFilterMode === 'mes') {
          const mesSeleccionado = mesSel.value; 
          if (!mesSeleccionado) return;

          cargarKpisPorMes(mesSeleccionado);
          cargarGraficos(mesSeleccionado);
      }
  }

  // --- Listeners para los Toggles y Filtros ---
  function cambiarModoFiltro(nuevoModo) {
      currentFilterMode = nuevoModo;
      if (nuevoModo === 'dia') {
          if (diaSel) diaSel.style.display = 'block';
          if (mesSel) mesSel.style.display = 'none';
          if (btnFilterDia) btnFilterDia.classList.add('active');
          if (btnFilterMes) btnFilterMes.classList.remove('active');
          
          // Sincronizar el mes del dropdown con el día seleccionado
          if (diaSel && mesSel) {
              const mesDelDia = diaSel.value.substring(0, 7) + '-01';
              mesSel.value = mesDelDia;
          }

      } else {
          if (diaSel) diaSel.style.display = 'none';
          if (mesSel) mesSel.style.display = 'block';
          if (btnFilterDia) btnFilterDia.classList.remove('active');
          if (btnFilterMes) btnFilterMes.classList.add('active');
      }
      actualizarDashboard();
  }

  if (btnFilterDia) btnFilterDia.addEventListener('click', () => cambiarModoFiltro('dia'));
  if (btnFilterMes) btnFilterMes.addEventListener('click', () => cambiarModoFiltro('mes'));
  if (diaSel) diaSel.addEventListener('change', actualizarDashboard);
  if (mesSel) mesSel.addEventListener('change', actualizarDashboard);

  // --- Carga Inicial ---
  (function cargaInicial() {
      if (diaSel) diaSel.value = getTodayDateString();
      if (mesSel) mesSel.value = getTodayMonthString();
      cambiarModoFiltro('dia'); 
  })();

});