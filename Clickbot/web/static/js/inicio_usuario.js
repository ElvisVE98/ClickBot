document.addEventListener('DOMContentLoaded', function () {
    
    // --- Mis funciones de ayuda (formato, etc.) ---
    const pad2 = n => String(n).padStart(2, '0');
    const formatearPeso = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-CL');

    function fmtFechaCorta(iso) {
        if (!iso || !iso.includes('-')) return '--';
        const parts = iso.split('-');
        if (parts.length !== 3) return iso;
        const [Y, M, D] = parts;
        return `${D}/${M}/${Y}`;
    }

    function buildUrl(path, params) {
        const url = new URL(path, window.location.origin);
        Object.entries(params || {}).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
        });
        return url.pathname + (url.search || '');
    }

    // --- Aquí agarro mis elementos del DOM ---
    const kpiCountDia = document.getElementById('kpi-usuario-ventas-dia-count');
    const kpiTotalDia = document.getElementById('kpi-usuario-ventas-dia-total');
    const kpiTotalHist = document.getElementById('kpi-usuario-ventas-total-historico');
    const tbody = document.getElementById('tabla-usuario-ventas-dia-body');

    // Agarro los elementos nuevos del interruptor
    const verDiaRadio = document.getElementById('verDia');
    const verMesRadio = document.getElementById('verMes');
    const diaPickerContainer = document.getElementById('dia-picker-container');
    const mesPickerContainer = document.getElementById('mes-picker-container');
    const diaSel = document.getElementById('dia-usuario-selector');
    const mesSel = document.getElementById('mes-usuario-selector'); // Mi selector de mes

    // --- Inicio mis selectores con la fecha de hoy ---
    function initSelectors() {
        const d = new Date();
        const today = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
        const thisMonth = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
        
        if (diaSel) diaSel.value = today;
        if (mesSel) mesSel.value = thisMonth;
    }
    initSelectors();

    // --- Mis funciones de API para DÍA (las que ya tenía) ---
    async function cargarKpisDia(date) {
        // ... (código idéntico al que ya tenía) ...
        if (!kpiCountDia || !kpiTotalDia || !kpiTotalHist) return;
        try {
            const url = buildUrl('/api/usuario/kpis_dia/', { dia: date });
            const r = await fetch(url);
            if (!r.ok) throw new Error('Fallo de red KPI');
            const data = await r.json();
            kpiCountDia.textContent = data.numero_ventas_dia ?? '0';
            kpiTotalDia.textContent = formatearPeso(data.monto_vendido_dia ?? 0);
            kpiTotalHist.textContent = data.numero_total_ventas ?? '0';
        } catch (e) {
            console.error(e);
            kpiCountDia.textContent = 'Error';
            kpiTotalDia.textContent = 'Error';
            kpiTotalHist.textContent = 'Error';
        }
    }

    async function cargarTablaDia(date) {
        // ... (código idéntico al que ya tenía) ...
        if (!tbody) return;
        try {
            const url = buildUrl('/api/usuario/ventas_dia/', { dia: date });
            const r = await fetch(url);
            if (!r.ok) throw new Error('Fallo de red tabla');
            const data = await r.json();
            const ventas = data.ventas || [];
            if (ventas.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" class="empty-table-cell">No hay ventas en el día seleccionado.</td></tr>`;
                return;
            }
            tbody.innerHTML = ventas.map(v => `
                <tr>
                    <td>
                        <a href="#" class="venta-id-link" onclick="mostrarDetalleVenta(${v.idventas}, event)">
                            #${v.idventas}
                        </a>
                    </td>
                    <td>${fmtFechaCorta(v.fechaventa)}</td>
                    <td>${v.productos_count ?? '-'}</td>
                    <td>${formatearPeso(v.totalventa)}</td>
                </tr>
            `).join('');
        } catch (e) {
            console.error(e);
            tbody.innerHTML = `<tr><td colspan="4" class="empty-table-cell error-cell">Error al cargar las ventas.</td></tr>`;
        }
    }

    // --- Mis NUEVAS funciones para cargar datos del MES ---
    async function cargarKpisMes(month) { // month es "YYYY-MM"
        if (!kpiCountDia || !kpiTotalDia) return;
        try {
            // Llamo a mi nueva URL de API
            const url = buildUrl('/api/usuario/kpis_mes/', { mes: month });
            const r = await fetch(url);
            if (!r.ok) throw new Error('Fallo de red KPI Mes');
            const data = await r.json();
            
            // Uso las claves que definí en mi vista de Django
            kpiCountDia.textContent = data.numero_ventas_mes ?? '0';
            kpiTotalDia.textContent = formatearPeso(data.monto_vendido_mes ?? 0);
            
            // El KPI histórico no lo toco, quiero que mantenga su valor
        } catch (e) {
            console.error(e);
            kpiCountDia.textContent = 'Error';
            kpiTotalDia.textContent = 'Error';
        }
    }

    async function cargarTablaMes(month) {
        if (!tbody) return;
        try {
            // Llamo a mi nueva URL de API
            const url = buildUrl('/api/usuario/ventas_mes/', { mes: month });
            const r = await fetch(url);
            if (!r.ok) throw new Error('Fallo de red tabla Mes');
            const data = await r.json();
            const ventas = data.ventas || [];
            if (ventas.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" class="empty-table-cell">No hay ventas en el mes seleccionado.</td></tr>`;
                return;
            }
            // Re-uso la misma lógica de renderizado que 'cargarTablaDia'
            tbody.innerHTML = ventas.map(v => `
                <tr>
                    <td>
                        <a href="#" class="venta-id-link" onclick="mostrarDetalleVenta(${v.idventas}, event)">
                            #${v.idventas}
                        </a>
                    </td>
                    <td>${fmtFechaCorta(v.fechaventa)}</td>
                    <td>${v.productos_count ?? '-'}</td>
                    <td>${formatearPeso(v.totalventa)}</td>
                </tr>
            `).join('');
        } catch (e) {
            console.error(e);
            tbody.innerHTML = `<tr><td colspan="4" class="empty-table-cell error-cell">Error al cargar las ventas del mes.</td></tr>`;
        }
    }

    // --- Mis funciones principales de carga ---

    // Mi función principal para cargar los datos del DÍA
    async function cargarDatosDia(date) {
        if (!date) return;
        if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="empty-table-cell">Cargando...</td></tr>`;
        if (kpiCountDia) kpiCountDia.textContent = '...';
        if (kpiTotalDia) kpiTotalDia.textContent = '...';
        
        // Espero a que ambas cosas (KPIs y Tabla) terminen
        await Promise.all([cargarKpisDia(date), cargarTablaDia(date)]);
    }
    
    // Mi función principal para cargar los datos del MES
    async function cargarDatosMes(month) { // month es "YYYY-MM"
        if (!month) return;
        if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="empty-table-cell">Cargando...</td></tr>`;
        if (kpiCountDia) kpiCountDia.textContent = '...';
        if (kpiTotalDia) kpiTotalDia.textContent = '...';
        
        // Espero a que ambas cosas (KPIs y Tabla) terminen
        await Promise.all([cargarKpisMes(month), cargarTablaMes(month)]);
    }

    // --- Lógica de Eventos ---

    // Esta es mi función central, decide qué mostrar y qué cargar
    function actualizarVistaYRecargar() {
        if (verDiaRadio.checked) {
            // 1. Muestro/Oculto los selectores
            diaPickerContainer.style.display = 'block';
            mesPickerContainer.style.display = 'none';
            
            // 2. Mando a cargar los datos del DÍA que elegí
            cargarDatosDia(diaSel.value);
            
            // 3. Aprovecho de actualizar los títulos
            document.querySelector('.kpi-title').textContent = "Ventas del Día";
            document.querySelector('.card-header h3').textContent = "Ventas del Día Seleccionado";

        } else {
            // 1. Muestro/Oculto los selectores
            diaPickerContainer.style.display = 'none';
            mesPickerContainer.style.display = 'block';
            
            // 2. Mando a cargar los datos del MES que elegí
            cargarDatosMes(mesSel.value);
            
            // 3. Aprovecho de actualizar los títulos
            document.querySelector('.kpi-title').textContent = "Ventas del Mes";
            document.querySelector('.card-header h3').textContent = "Ventas del Mes Seleccionado";
        }
    }

    // --- Mis Event Listeners ---

    // Aquí escucho los cambios en los botones de radio (Día/Mes)
    verDiaRadio.addEventListener('change', actualizarVistaYRecargar);
    verMesRadio.addEventListener('change', actualizarVistaYRecargar);
    
    // También escucho cambios en los selectores de fecha
    diaSel.addEventListener('change', () => {
        if (verDiaRadio.checked) { // Solo recargo si estoy viendo la vista de DÍA
            cargarDatosDia(diaSel.value);
        }
    });
    
    mesSel.addEventListener('change', () => {
        if (verMesRadio.checked) { // Solo recargo si estoy viendo la vista de MES
            cargarDatosMes(mesSel.value);
        }
    });

    // --- Carga Inicial ---
    // Llamo a mi función principal para cargar los datos del día por defecto
    actualizarVistaYRecargar();

    // --- Lógica del Modal (la dejo como estaba) ---
    if (typeof window.mostrarDetalleVenta === 'undefined') {
        console.warn('La función mostrarDetalleVenta no está definida globalmente. El detalle de venta no funcionará.');
        window.mostrarDetalleVenta = function(id, event) {
            if (event) event.preventDefault();
            alert(`Falta función mostrarDetalleVenta para ID: ${id}`);
        }
    }
});