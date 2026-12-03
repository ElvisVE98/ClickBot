document.addEventListener('DOMContentLoaded', function () {
    // ===== Estado =====
    let ventasData = [];
    let contadorVentas = 0;
    let ultimaVentaGuardadaId = null;
    let efectivoUltimoVuelto = null;

    // ===== DOM =====
    const nuevoProducto = document.getElementById('nuevo-producto');
    const nuevoSku = document.getElementById('nuevo-sku');
    const nuevoPrecio = document.getElementById('nuevo-precio');
    const nuevaCantidad = document.getElementById('nueva-cantidad');
    const nuevoTotal = document.getElementById('nuevo-total');
    const nuevoMetodo = document.getElementById('nuevo-metodo');
    const tbodyVentas = document.getElementById('tbody-ventas');
    const subtotalDisplay = document.getElementById('subtotal-display');
    const ivaDisplay = document.getElementById('iva-display');
    const totalDisplay = document.getElementById('total-display');
    const btnAgregar = document.getElementById('agregar-venta');
    const btnGuardar = document.getElementById('guardar-ventas');

    // Historial / Detalle
    const tbodyVentasRecientes = document.getElementById('tbody-ventas-recientes');
    const btnRefresh = document.getElementById('refresh-ventas');
    const modalDetalle = document.getElementById('modal-detalle');
    const modalClose = document.getElementById('modal-close');

    // Modales propios
    const modalBoletaConfirm = document.getElementById('modal-boleta-confirm');
    const btnSiBoleta = document.getElementById('btn-si-boleta');
    const btnNoBoleta = document.getElementById('btn-no-boleta');
    const modalBoleta = document.getElementById('modal-boleta');
    const btnImprimirBoleta = document.getElementById('btn-imprimir-boleta');
    const boletaPrintArea = document.getElementById('boleta-print-area');

    // Modal genérico confirm
    const modalConfirm = document.getElementById('modal-confirm');
    const confirmTitle = document.getElementById('confirm-title');
    const confirmMessage = document.getElementById('confirm-message');
    const confirmDetail = document.getElementById('confirm-detail');
    const btnConfirmOk = document.getElementById('confirm-accept');
    const btnConfirmNo = document.getElementById('confirm-cancel');

    const inputFecha = document.getElementById('nueva-fecha');

    // ===== Modal efectivo INTEGRADO BONITO =====
    function mostrarModalEfectivo(totalVenta) {
        return new Promise(resolve => {
            const modal = document.getElementById('modal-efectivo');
            if (!modal) {
                console.error("El modal de efectivo ('modal-efectivo') no se encontró en el DOM.");
                return resolve(true);
            }
            const input = document.getElementById('efectivo-monto-input');
            const totalLabel = document.getElementById('efectivo-total');
            const err = document.getElementById('efectivo-error');
            const vueltoGroup = document.getElementById('efectivo-vuelto-group');
            const vueltoEl = document.getElementById('efectivo-vuelto');
            const btnOk = document.getElementById('efectivo-ok');
            const btnCancel = document.getElementById('efectivo-cancel');

            totalLabel.textContent = formatearPeso(totalVenta);
            input.value = '';
            err.style.display = 'none';
            vueltoGroup.style.display = 'none';

            function cerrar(res) {
                modal.style.display = 'none';
                btnOk.removeEventListener('click', submitFn);
                btnCancel.removeEventListener('click', cancelFn);
                document.removeEventListener('keydown', escFn);
                input.removeEventListener('input', inputFn);
                if (modal.querySelector('.modal-close')) modal.querySelector('.modal-close').onclick = null;
                resolve(res);
            }

            function escFn(ev) {
                if (ev.key === 'Escape') cerrar(false);
            }

            function cancelFn() {
                cerrar(false);
            }

            function submitFn() {
                const valStr = input.value;
                let monto = parseFloat(valStr.replace(/[^0-9.,-]/g, '').replace(',', '.'));
                if (isNaN(monto)) {
                    err.textContent = 'Monto inválido';
                    err.style.display = '';
                    vueltoGroup.style.display = 'none';
                    return;
                }
                if (monto < totalVenta) {
                    err.textContent = 'El monto entregado es insuficiente.';
                    err.style.display = '';
                    vueltoGroup.style.display = 'none';
                    return;
                }
                const vuelto = monto - totalVenta;
                vueltoEl.textContent = formatearPeso(vuelto);
                vueltoGroup.style.display = '';
                efectivoUltimoVuelto = vuelto;
                setTimeout(() => cerrar(true), 600);
            }

            function inputFn() {
                err.style.display = 'none';
                let valor = parseFloat(input.value.replace(/[^0-9.,-]/g, '').replace(',', '.'));
                if (!isNaN(valor) && valor >= totalVenta) {
                    vueltoEl.textContent = formatearPeso(valor - totalVenta);
                    vueltoGroup.style.display = '';
                } else {
                    vueltoGroup.style.display = 'none';
                }
            }

            btnOk.addEventListener('click', submitFn);
            btnCancel.addEventListener('click', cancelFn);
            document.addEventListener('keydown', escFn);
            input.addEventListener('input', inputFn);
            if (modal.querySelector('.modal-close')) modal.querySelector('.modal-close').onclick = () => cerrar(false);

            modal.style.display = 'flex';
            setTimeout(() => input.focus(), 150);
        });
    }

    // ===== Helpers =====
    function getSelectedOption(sel) {
        const i = sel.selectedIndex;
        return i < 0 ? null : sel.options[i] || null;
    }

    function hayProductoSeleccionado() {
        const opt = getSelectedOption(nuevoProducto);
        return !!(opt && opt.value && opt.value.trim() !== '' && opt.value !== '0' && opt.value !== 'placeholder');
    }

    function setBtnState(el, enabled, titleWhenDisabled) {
        el.disabled = !enabled;
        el.style.opacity = enabled ? '1' : '0.6';
        el.style.pointerEvents = enabled ? 'auto' : 'none';
        if (!enabled && titleWhenDisabled) el.title = titleWhenDisabled;
        else el.title = '';
    }

    function leerDatosDeOpcion(opt) {
        const sku = (opt.getAttribute('data-sku') || opt.dataset?.sku || '').trim();
        const precioAttr = (opt.getAttribute('data-precio') || opt.dataset?.precio || '0').toString();
        const precio = parseFloat(precioAttr.replace(',', '.')) || 0;
        return {
            sku,
            precio
        };
    }

    function formatearFechaBonita(yymd) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(yymd)) {
        const [y, m, d] = yymd.split('-');
        return `${d}-${m}-${y}`;
    }
    
    const fecha = new Date(yymd);
    if (!isNaN(fecha)) {
        const dia = String(fecha.getDate()).padStart(2, '0');
        const mes = String(fecha.getMonth() + 1).padStart(2, '0');
        const año = fecha.getFullYear();
        return `${dia}-${mes}-${año}`;
    }
    
    return yymd; 
}
    function formatearPeso(n) {
        return '$' + Math.round(Number(n) || 0).toLocaleString('es-CL');
    }

    function capitalizarPrimeraLetra(s) {
        return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
    }

    function truncarTexto(t, max) {
        return !t ? '' : (t.length <= max ? t : t.substring(0, max) + '...');
    }

    function getCsrfToken() {
        return document.querySelector('[name=csrfmiddlewaretoken]')?.value ||
            document.querySelector('input[name="csrfmiddlewaretoken"]')?.value || '';
    }

    function mostrarToast(msg, tipo = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${tipo}`;
        toast.innerHTML = `<span class="toast-icon">${tipo==='success'?'✅':'❌'}</span><span class="toast-message" style="white-space: pre-line;">${msg}</span>`;
        Object.assign(toast.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            background: tipo === 'success' ? '#10b981' : '#ef4444',
            color: '#fff',
            padding: '16px 24px',
            borderRadius: '8px',
            zIndex: '10000',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            fontSize: '0.9rem',
            fontWeight: '500',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            transform: 'translateX(100%)',
            opacity: '0',
            transition: 'all .3s ease',
            maxWidth: '400px',
            lineHeight: '1.4'
        });
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.transform = 'translateX(0)';
            toast.style.opacity = '1';
        }, 100);
        setTimeout(() => {
            toast.style.transform = 'translateX(100%)';
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 6000);
    }

    // —— errores inline ——
    function ensureErrorNode(inputEl) {
        let node = inputEl?.nextElementSibling;
        if (!node || !node.classList.contains('field-error')) {
            node = document.createElement('span');
            node.className = 'field-error';
            node.style.display = 'none';
            inputEl.insertAdjacentElement('afterend', node);
        }
        return node;
    }

    function setFieldError(inputEl, msg) {
        if (!inputEl) return;
        const node = ensureErrorNode(inputEl);
        node.textContent = msg || '';
        node.style.display = msg ? 'block' : 'none';
        inputEl.classList.toggle('is-invalid', !!msg);
    }

    function clearFieldError(inputEl) {
        setFieldError(inputEl, '');
    }

    // —— validadores ——
    function isFechaValida() {
        const v = inputFecha?.value?.trim();
        return !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
    }

    function isProductoValido() {
        return hayProductoSeleccionado();
    }

    function isMetodoValido() {
        return !!(nuevoMetodo.value && nuevoMetodo.value !== '');
    }

    function isCantidadValida() {
        const n = parseInt(nuevaCantidad.value, 10);
        return Number.isFinite(n) && n > 0;
    }

    // —— Modales utilitarios ——
    function abrirModal(el) {
        if (el) el.style.display = 'flex';
    }

    function cerrarModalEl(el) {
        if (el) el.style.display = 'none';
    }

    function modalConfirmar({
        title = 'Confirmar',
        message = '¿Seguro?',
        detail = '',
        okText = 'Aceptar',
        cancelText = 'Cancelar'
    }) {
        return new Promise((resolve) => {
            confirmTitle.textContent = title;
            confirmMessage.textContent = message;
            if (detail && String(detail).trim() !== '') {
                confirmDetail.textContent = detail;
                confirmDetail.style.display = 'block';
            } else {
                confirmDetail.textContent = '';
                confirmDetail.style.display = 'none';
            }
            btnConfirmOk.textContent = okText;
            btnConfirmNo.textContent = cancelText;

            const onOk = () => {
                cleanup();
                resolve(true);
            };
            const onNo = () => {
                cleanup();
                resolve(false);
            };
            const onClose = (e) => {
                const btn = e.target.closest('.modal-close');
                if (btn && btn.dataset.close === 'confirm') {
                    cleanup();
                    resolve(false);
                }
            };

            function cleanup() {
                btnConfirmOk.removeEventListener('click', onOk);
                btnConfirmNo.removeEventListener('click', onNo);
                document.removeEventListener('click', onClose);
                cerrarModalEl(modalConfirm);
            }
            btnConfirmOk.addEventListener('click', onOk);
            btnConfirmNo.addEventListener('click', onNo);
            document.addEventListener('click', onClose);

            abrirModal(modalConfirm);
            btnConfirmOk.focus();
        });
    }

    // Cierres de X
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('.modal-close');
        if (!btn) return;
        const which = btn.dataset.close;
        if (which === 'boleta') cerrarModalEl(modalBoleta);
        if (which === 'boleta-confirm') cerrarModalEl(modalBoletaConfirm);
        if (which === 'confirm') cerrarModalEl(modalConfirm);
        if (which === 'efectivo') cerrarModalEl(document.getElementById('modal-efectivo'));
        if (btn.id === 'modal-close') cerrarModalEl(modalDetalle);
    });

    // ===== Eventos UI =====
    nuevoProducto.addEventListener('change', onProductoChange);
    nuevoPrecio.addEventListener('input', calcularTotal);
    nuevaCantidad.addEventListener('input', calcularTotal);
    btnAgregar.addEventListener('click', agregarVenta);
    btnGuardar.addEventListener('click', guardarVentas);
    nuevaCantidad.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            agregarVenta();
        }
    });

    // Validación en vivo
    if (inputFecha) inputFecha.addEventListener('change', () => {
        clearFieldError(inputFecha);
        actualizarEstadoBotonAgregar();
    });
    nuevoProducto.addEventListener('change', () => {
        clearFieldError(nuevoProducto);
        actualizarEstadoBotonAgregar();
    });
    nuevoMetodo.addEventListener('change', () => {
        clearFieldError(nuevoMetodo);
        actualizarEstadoBotonAgregar();
    });
    nuevaCantidad.addEventListener('input', () => {
        clearFieldError(nuevaCantidad);
        actualizarEstadoBotonAgregar();
    });

    // Delegación eliminar 
    tbodyVentas.addEventListener('click', async function (e) {
        if (!e.target.closest('.btn-eliminar-venta')) return;
        const row = e.target.closest('tr');
        const id = row?.dataset?.ventaId ? parseInt(row.dataset.ventaId) : null;
        if (!id) return;
        const venta = ventasData.find(v => v.id === id);
        const ok = await modalConfirmar({
            title: 'Eliminar producto',
            message: `¿Eliminar "${venta?.productoNombre || 'este producto'}"?`,
            detail: `SKU: ${venta?.sku || '-'}\nCantidad: ${venta?.cantidad || 0}\nSubtotal: ${formatearPeso(venta?.total || 0)}`,
            okText: 'Eliminar',
            cancelText: 'Cancelar'
        });
        if (ok) eliminarVenta(id);
    });

    if (btnRefresh) btnRefresh.addEventListener('click', cargarVentasRecientes);
    if (modalClose) modalClose.addEventListener('click', () => cerrarModalEl(modalDetalle));
    if (modalDetalle) modalDetalle.addEventListener('click', (e) => {
        if (e.target === modalDetalle) cerrarModalEl(modalDetalle);
    });

    // ===== Lógica =====
    function actualizarEstadoBotonAgregar() {
        const enabled = isFechaValida() && isProductoValido() && isMetodoValido() && isCantidadValida();
        btnAgregar.disabled = !enabled;
        btnAgregar.style.opacity = enabled ? '1' : '0.6';
        btnAgregar.style.pointerEvents = enabled ? 'auto' : 'none';
        btnAgregar.title = enabled ? 'Agregar producto a la venta' : 'Complete los campos requeridos';
    }

    function onProductoChange() {
        const opt = getSelectedOption(nuevoProducto);
        if (opt && hayProductoSeleccionado()) {
            const {
                sku,
                precio
            } = leerDatosDeOpcion(opt);
            nuevoSku.textContent = sku || '--';
            nuevoPrecio.value = (precio || 0).toFixed(2);
            calcularTotal();
        } else {
            nuevoSku.textContent = '--';
            nuevoPrecio.value = '0.00';
            calcularTotal();
        }
        actualizarEstadoBotonAgregar();
    }

    function calcularTotal() {
        const precio = parseFloat(nuevoPrecio.value) || 0;
        const cantidad = parseInt(nuevaCantidad.value) || 1;
        const total = precio * cantidad;
        nuevoTotal.textContent = formatearPeso(total);
    }

    function buscarIndexVentaMerge(productoId, precio, metodo) {
        return ventasData.findIndex(v => v.productoId === productoId && Number(v.precio) === Number(precio) && String(v.metodo) === String(metodo));
    }

    function agregarVenta() {
        if (inputFecha) clearFieldError(inputFecha);
        clearFieldError(nuevoProducto);
        clearFieldError(nuevoMetodo);
        clearFieldError(nuevaCantidad);

        if (!isFechaValida()) {
            setFieldError(inputFecha, 'Seleccione una fecha.');
            inputFecha?.focus();
            actualizarEstadoBotonAgregar();
            return;
        }
        if (!isProductoValido()) {
            setFieldError(nuevoProducto, 'Seleccione un producto.');
            nuevoProducto.focus();
            actualizarEstadoBotonAgregar();
            return;
        }
        if (!isMetodoValido()) {
            setFieldError(nuevoMetodo, 'Seleccione un método de pago.');
            nuevoMetodo.focus();
            actualizarEstadoBotonAgregar();
            return;
        }
        if (!isCantidadValida()) {
            setFieldError(nuevaCantidad, 'Ingrese una cantidad mayor a 0.');
            nuevaCantidad.focus();
            actualizarEstadoBotonAgregar();
            return;
        }

        const opt = getSelectedOption(nuevoProducto);
        const productoId = parseInt(opt.value, 10);
        const productoNombre = opt.text;
        const {
            sku,
            precio
        } = leerDatosDeOpcion(opt);
        const cantidad = parseInt(nuevaCantidad.value, 10);
        const metodo = nuevoMetodo.value;
        const fecha = inputFecha.value;

        const idx = buscarIndexVentaMerge(productoId, precio, metodo);
        if (idx >= 0) {
            ventasData[idx].cantidad += cantidad;
            ventasData[idx].total = ventasData[idx].precio * ventasData[idx].cantidad;
            actualizarFilaVenta(ventasData[idx]);
            limpiarFormulario(false);
            actualizarResumen();
            return;
        }

        const venta = {
            id: ++contadorVentas,
            fecha,
            productoId,
            productoNombre,
            sku,
            precio,
            cantidad,
            metodo,
            total: precio * cantidad
        };
        ventasData.push(venta);
        agregarFilaVenta(venta);
        limpiarFormulario(false);
        actualizarResumen();
    }

    function agregarFilaVenta(venta) {
        const row = document.createElement('tr');
        row.className = 'fila-venta-agregada';
        row.dataset.ventaId = venta.id;
        row.innerHTML = `
      <td>${formatearFechaBonita(venta.fecha)}</td>
      <td title="${venta.productoNombre}">${truncarTexto(venta.productoNombre,25)}</td>
      <td>${venta.sku}</td>
      <td>${formatearPeso(venta.precio)}</td>
      <td>${capitalizarPrimeraLetra(venta.metodo)}</td>
      <td class="display-total">${formatearPeso(venta.total)}</td>
      <td class="display-cantidad">${venta.cantidad}</td>
      <td><button class="btn-eliminar-venta" title="Eliminar producto">✕</button></td>
    `;
        tbodyVentas.appendChild(row);
    }

    function actualizarFilaVenta(venta) {
        const row = [...tbodyVentas.querySelectorAll('tr')].find(tr => Number(tr.dataset.ventaId) === venta.id);
        if (!row) return;
        row.querySelector('.display-total').textContent = formatearPeso(venta.total);
        row.querySelector('.display-cantidad').textContent = String(venta.cantidad);
    }

    function eliminarVenta(ventaId) {
        ventasData = ventasData.filter(v => v.id !== ventaId);
        const row = document.querySelector(`tr[data-venta-id="${ventaId}"]`);
        if (row) row.remove();
        actualizarResumen();
        mostrarToast('Producto eliminado de la venta', 'success');
    }

    function limpiarFormulario(limpiarTodo = true) {
        nuevoProducto.value = '';
        nuevoSku.textContent = '--';
        nuevoPrecio.value = '';
        nuevaCantidad.value = '1';
        nuevoTotal.textContent = '$0';
        clearFieldError(nuevoProducto);
        clearFieldError(nuevoMetodo);
        clearFieldError(nuevaCantidad);
        if (limpiarTodo && inputFecha) {
            inputFecha.value = new Date().toISOString().split('T')[0];
            clearFieldError(inputFecha);
            nuevoMetodo.value = '';
        }
        nuevoProducto.focus();
        actualizarEstadoBotonAgregar();
    }

    function actualizarResumen() {
        const subtotal = ventasData.reduce((s, v) => s + v.total, 0);
        const iva = subtotal * 0.19;
        const totalFinal = subtotal + iva;

        subtotalDisplay.textContent = formatearPeso(subtotal);
        ivaDisplay.textContent = formatearPeso(iva);
        totalDisplay.textContent = formatearPeso(totalFinal);

        const enabled = ventasData.length > 0;
        setBtnState(btnGuardar, enabled);
        btnGuardar.innerHTML = enabled ?
            `<span class="btn-icono">🔒</span><span class="btn-texto">Guardar Venta (${ventasData.length} productos)</span>` :
            `<span class="btn-icono">🔒</span><span class="btn-texto">Guardar Venta</span>`;
    }

    async function guardarVentas() {
        if (ventasData.length === 0) {
            return;
        }
        const totalProductos = ventasData.length;
        const subtotalVenta = ventasData.reduce((s, v) => s + v.total, 0);
        const ivaVenta = subtotalVenta * 0.19;
        const totalVentaConIva = subtotalVenta + ivaVenta;
        const resumenProductos = ventasData.map(v => `• ${v.productoNombre} x${v.cantidad}`).join('\n');

        const hayEfectivo = ventasData.some(v => {
            const metodo = (v.metodo || '').toString().toLowerCase().trim();
            return ['efectivo', 'cash', 'contado'].includes(metodo);
        });

        let detalleConfirm = `Productos: ${totalProductos}\nSubtotal (Neto): ${formatearPeso(subtotalVenta)}\nIVA (19%): ${formatearPeso(ivaVenta)}\nTotal a Pagar: ${formatearPeso(totalVentaConIva)}\n\nDetalle:\n${resumenProductos}`;

        if (hayEfectivo) {
            try {
                const okEfectivo = await mostrarModalEfectivo(totalVentaConIva);
                if (!okEfectivo) {
                    mostrarToast('Pago en efectivo no confirmado o monto insuficiente.', 'error');
                    return;
                }
                detalleConfirm += `\n\nVuelto: ${formatearPeso(efectivoUltimoVuelto)}\nMonto entregado: ${formatearPeso(totalVentaConIva + efectivoUltimoVuelto)}`;
            } catch (error) {
                console.error('Error en modal efectivo:', error);
                mostrarToast('Error en modal de efectivo: ' + error.message, 'error');
                return;
            }
        }

        const ok = await modalConfirmar({
            title: 'Guardar venta',
            message: `¿Guardar esta venta?`,
            detail: detalleConfirm,
            okText: 'Guardar',
            cancelText: 'Cancelar'
        });
        if (!ok) return;

        setBtnState(btnGuardar, false);
        btnGuardar.innerHTML = '<span class="btn-icono">⏳</span><span class="btn-texto">Guardando...</span>';

        
        try {
            const resp = await fetch('/api/ventas/guardar/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCsrfToken()
                },
                body: JSON.stringify({
                    ventas: ventasData
                })
            });

            if (!resp.ok) {
                const errorData = await resp.json().catch(() => null);
                if (errorData && errorData.message) {
                    throw new Error(errorData.message);
                }
                const errorText = await resp.text();
                throw new Error(`Error del servidor: ${resp.status}. ${errorText}`);
            }

            const result = await resp.json();

            if (result.success) {
                
                const newId = result.venta?.id; // Capturamos el ID de forma segura
                
                if (!newId) {
                    
                    // mostramos el error y evitamos el modal de confirmación.
                    mostrarToast('Venta guardada, pero el servidor no devolvió el ID de venta. Intente emitir la boleta manualmente desde el historial.', 'error');
                    
                    // Aseguramos que la interfaz se limpie y actualice
                    ventasData = [];
                    contadorVentas = 0;
                    tbodyVentas.innerHTML = '';
                    actualizarResumen();
                    limpiarFormulario(true);
                    setTimeout(cargarVentasRecientes, 800);
                    ultimaVentaGuardadaId = null; 
                    return; 
                }
               
                
                ultimaVentaGuardadaId = newId;
                const totalGuardadoConIva = result.venta?.total || 0;

                mostrarToast(`¡Venta guardada exitosamente!\nID: ${ultimaVentaGuardadaId}\nTotal: ${formatearPeso(totalGuardadoConIva)}`, 'success');
                ventasData = [];
                contadorVentas = 0;
                tbodyVentas.innerHTML = '';
                actualizarResumen();
                limpiarFormulario(true);
                setTimeout(cargarVentasRecientes, 800);
                abrirModal(modalBoletaConfirm); // Abrir modal solo si el ID existe
            } else {
                throw new Error(result.message || 'Error desconocido al guardar la venta');
            }
        } catch (err) {
            console.error('Error al guardar venta:', err);
            mostrarToast('Error al guardar:\n' + err.message, 'error');
        } finally {
            setBtnState(btnGuardar, true);
            actualizarResumen();
            efectivoUltimoVuelto = null;
        }
    }

    if (btnNoBoleta) btnNoBoleta.addEventListener('click', () => cerrarModalEl(modalBoletaConfirm));
    if (btnSiBoleta) btnSiBoleta.addEventListener('click', async () => {
        cerrarModalEl(modalBoletaConfirm);
        
       

        await cargarYMostrarBoleta(ultimaVentaGuardadaId);
    });

    async function cargarYMostrarBoleta(ventaId) {
        try {
            const resp = await fetch(`/api/ventas/detalle/${ventaId}/`);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const data = await resp.json();
            if (!data.success) throw new Error('No fue posible obtener el detalle de la venta');
            boletaPrintArea.innerHTML = buildBoletaInnerHTML(data.venta);
            abrirModal(modalBoleta);
        } catch (e) {
            console.error('Error al generar boleta:', e);
        }
    }
    if (btnImprimirBoleta) btnImprimirBoleta.addEventListener('click', () => window.print());

    function buildBoletaInnerHTML(venta) {
    const empresa = {
        nombre: 'Clickbot',
        giro: 'Comercio Minorista',
        rut: '76.123.456-7',
        direccion: 'Av. Siempre Viva 123, Santiago',
        telefono: '+56 9 1234 5678'
    };
    const fecha = venta.fecha ? formatearFechaBonita(venta.fecha) : formatearFechaBonita(new Date().toISOString().slice(0, 10));
    const metodo = venta.metodo ? capitalizarPrimeraLetra(venta.metodo) : '-';

    const subtotalNeto = venta.subtotal || 0;
    const iva = venta.iva || 0;
    const totalFinal = venta.total || 0;

    const filas = (venta.productos || []).map(p => {
        const nombre = p.producto || p.nombre || '';
        const sku = p.sku || '';
        const cant = p.cantidad || 0;
        const precio = formatearPeso(p.precio || 0);
        const sub = formatearPeso(p.subtotal || (Number(p.precio || 0) * Number(p.cantidad || 0)));
        return `<tr>
            <td class="boleta-producto">${nombre}<span class="boleta-sku">SKU: ${sku}</span></td>
            <td class="boleta-cantidad">${cant}</td>
            <td class="boleta-precio">${precio}</td>
            <td class="boleta-subtotal">${sub}</td>
        </tr>`;
    }).join('');

    return `
        <div class="boleta-header">
            <h1>${empresa.nombre}</h1>
            <p class="giro">${empresa.giro}</p>
            <p class="rut">RUT: ${empresa.rut}</p>
            <p class="contacto">${empresa.direccion}</p>
            <p class="contacto">${empresa.telefono}</p>
        </div>

        <div class="boleta-info">
            <div><strong>Boleta N°:</strong> ${venta.id}</div>
            <div><strong>Fecha:</strong> ${fecha}</div>
            <div><strong>Método de pago:</strong> ${metodo}</div>
        </div>

        <div class="boleta-detalle-titulo">Detalle</div>

        <table class="boleta-tabla">
            <thead>
                <tr>
                    <th>Producto</th>
                    <th>Cant</th>
                    <th>Precio</th>
                    <th>Subtot.</th>
                </tr>
            </thead>
            <tbody>
                ${filas || '<tr><td colspan="4" style="text-align: center; color: #999;">Sin productos</td></tr>'}
            </tbody>
        </table>

        <div class="boleta-totales">
            <div class="boleta-total-row subtotal">
                <span class="boleta-total-label">Subtotal (Neto)</span>
                <span class="boleta-total-valor">${formatearPeso(subtotalNeto)}</span>
            </div>
            <div class="boleta-total-row iva">
                <span class="boleta-total-label">IVA (19%)</span>
                <span class="boleta-total-valor">${formatearPeso(iva)}</span>
            </div>
            <div class="boleta-total-row gran-total">
                <span class="boleta-total-label">Total</span>
                <span class="boleta-total-valor">${formatearPeso(totalFinal)}</span>
            </div>
        </div>

        <div class="boleta-mensaje">
            <p class="boleta-gracias">¡Gracias por su compra!</p>
            <p class="boleta-aviso"> Este documento no reemplaza documentos tributarios electrónicos.</p>
        </div>
    `;
}

    // ===== Historial / Detalle existentes =====
    async function cargarVentasRecientes() {
        if (!tbodyVentasRecientes) return;
        try {
            tbodyVentasRecientes.innerHTML = '<tr><td colspan="4" class="loading-ventas">Cargando ventas...</td></tr>';
            const resp = await fetch('/api/ventas/recientes/');
            const result = await resp.json();
            if (result.success && result.ventas.length > 0) {
                tbodyVentasRecientes.innerHTML = '';
                result.ventas.slice(0, 15).forEach(v => {
                    const row = document.createElement('tr');
                    row.innerHTML = `<td><a href="#" class="venta-id-link" onclick="mostrarDetalleVenta(${v.id}, event)">#${v.id}</a></td><td>${v.fecha}</td><td>${v.metodo}</td><td>${formatearPeso(v.total)}</td>`;
                    tbodyVentasRecientes.appendChild(row);
                });
            } else {
                tbodyVentasRecientes.innerHTML = '<tr><td colspan="4" class="loading-ventas">No hay ventas registradas</td></tr>';
            }
        } catch (e) {
            console.error('Error al cargar ventas:', e);
            tbodyVentasRecientes.innerHTML = '<tr><td colspan="4" class="loading-ventas">Error al cargar ventas</td></tr>';
        }
    }

    window.mostrarDetalleVenta = async function (idVenta, event) {
        event.preventDefault();
        try {
            const resp = await fetch(`/api/ventas/detalle/${idVenta}/`);
            const result = await resp.json();

            if (result.success && modalDetalle) {
                const v = result.venta;

                const subtotalNeto = v.subtotal || 0;
                const iva = v.iva || 0;
                const totalBruto = v.total || 0;

                document.getElementById('modal-titulo').textContent = `Detalle de Venta #${v.id}`;
                document.getElementById('detalle-fecha').textContent = v.fecha;
                document.getElementById('detalle-metodo').textContent = v.metodo;
                document.getElementById('detalle-subtotal').textContent = formatearPeso(subtotalNeto);
                document.getElementById('detalle-iva').textContent = formatearPeso(iva);
                document.getElementById('detalle-total').textContent = formatearPeso(totalBruto);

                const tbodyProd = document.getElementById('tbody-detalle-productos');
                tbodyProd.innerHTML = '';
                if (v.productos?.length) {
                    v.productos.forEach(p => {
                        const r = document.createElement('tr');
                        r.innerHTML = `<td>${p.producto}</td><td>${p.sku}</td><td>${p.cantidad}</td><td>${formatearPeso(p.precio)}</td><td>${formatearPeso(p.subtotal)}</td>`;
                        tbodyProd.appendChild(r);
                    });
                }
                modalDetalle.style.display = 'flex';
            } else {
                mostrarToast('Error al cargar detalle de venta', 'error');
            }
        } catch (e) {
            console.error('Error al cargar detalle:', e);
            mostrarToast('Error al cargar detalle de venta', 'error');
        }
    };

    // ===== Init =====
    if (inputFecha) inputFecha.value = new Date().toISOString().split('T')[0];
    calcularTotal();
    actualizarResumen();
    cargarVentasRecientes();
    actualizarEstadoBotonAgregar();
    if (nuevoProducto) nuevoProducto.focus();
    console.log('Sistema de ventas inicializado correctamente');




if (inputFecha) {
        // 1. Establezco la fecha de hoy
        inputFecha.value = new Date().toISOString().split('T')[0];
        
        // 2. FUERZO READONLY para que no se pueda editar
        inputFecha.setAttribute('readonly', 'readonly'); 
    }
    
    calcularTotal();
    actualizarResumen();
    cargarVentasRecientes();
    actualizarEstadoBotonAgregar();
    if (nuevoProducto) nuevoProducto.focus();
    console.log('Sistema de ventas inicializado correctamente');

    document.addEventListener('keydown', function(event) {
        
    
        if (event.ctrlKey && event.key.toLowerCase() === 'z') {
            event.preventDefault(); 
            
       
            console.log("Atajo Ctrl+Z: Ejecutando agregarVenta()");
            agregarVenta(); 
        }
      
        if (event.ctrlKey && event.key.toLowerCase() === 'v') {
            const tag = document.activeElement.tagName.toLowerCase();
            const esCampoTexto = tag === 'input' || tag === 'textarea';

            
            if (!esCampoTexto) {
                event.preventDefault(); 
                console.log("Atajo Ctrl+V: Ejecutando guardarVentas()");
                guardarVentas();
            }
        }
    });

});




