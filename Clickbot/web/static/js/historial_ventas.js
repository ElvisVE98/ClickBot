

(() => {
    document.addEventListener('DOMContentLoaded', () => {
        const tablaHistorial = document.getElementById('tabla-historial');
        const modalDetalle = document.getElementById('modal-detalle'); 

       
        // Función para formatear números como moneda chilena
        const formatearPeso = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('es-CL');

        function openModal(modal) {
            if (modal) modal.classList.add('is-visible');
        }
        function closeModal(modal) {
            if (modal) modal.classList.remove('is-visible');
        }

        /**
         * @param {object} ventaData 
         * @returns {string} 
         */
        function buildModalContentHTML(ventaData) {
            
            let productRows = '';
            if (ventaData.productos && ventaData.productos.length > 0) {
                productRows = ventaData.productos.map(p => `
                    <tr>
                        <td>${p.producto}</td>
                        <td>${p.sku}</td>
                        <td>${p.cantidad}</td>
                        <td>${formatearPeso(p.precio)}</td>
                        <td>${formatearPeso(p.subtotal)}</td>
                    </tr>
                `).join('');
            } else {
                productRows = '<tr><td colspan="5">No se encontraron productos para esta venta.</td></tr>';
            }

            
            return `
                <div class="modal-detalle-contenido">
                    <div class="modal-detalle-header">
                        <h3 class="modal-detalle-titulo">Detalle de Venta #${ventaData.id}</h3>
                        <button class="modal-close" id="modal-close-dynamic" aria-label="Cerrar modal">✕</button>
                    </div>
                    <div class="modal-detalle-info">
                        <div class="info-linea"><span class="info-label">Fecha:</span><span class="info-valor">${ventaData.fecha}</span></div>
                        <div class="info-linea"><span class="info-label">Método:</span><span class="info-valor">${ventaData.metodo}</span></div>
                        <hr class="info-divider">
                        <div class="info-linea"><span class="info-label">Subtotal (Neto):</span><span class="info-valor">${formatearPeso(ventaData.subtotal)}</span></div>
                        <div class="info-linea"><span class="info-label">IVA (19%):</span><span class="info-valor">${formatearPeso(ventaData.iva)}</span></div>
                        <div class="info-linea total"><span class="info-label">Total:</span><span class="info-valor">${formatearPeso(ventaData.total)}</span></div>
                    </div>
                    <div class="modal-detalle-productos">
                        <h4>Productos:</h4>
                        <table class="tabla-detalle-productos">
                            <thead>
                                <tr><th>Producto</th><th>SKU</th><th>Cantidad</th><th>Precio</th><th>Subtotal</th></tr>
                            </thead>
                            <tbody>${productRows}</tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        async function fetchAndShowSaleDetails(ventaId) {
            if (!modalDetalle) return;

           
            modalDetalle.innerHTML = '<div class="modal-detalle-contenido"><div style="padding: 2rem; text-align: center;">Cargando...</div></div>';
            openModal(modalDetalle);

            try {
                const response = await fetch(`/api/ventas/detalle/${ventaId}/`);
                if (!response.ok) throw new Error('No se pudo obtener el detalle de la venta.');
                
                const data = await response.json();
                if (!data.success) throw new Error(data.error || 'Error en la respuesta del servidor.');

                
                const modalContent = buildModalContentHTML(data.venta);

                
                modalDetalle.innerHTML = modalContent;

                
                const newCloseButton = document.getElementById('modal-close-dynamic');
                if (newCloseButton) {
                    newCloseButton.addEventListener('click', () => closeModal(modalDetalle));
                }

            } catch (error) {
                console.error('Error al cargar detalles de la venta:', error);
                
                modalDetalle.innerHTML = `<div class="modal-detalle-contenido"><div class="modal-header"><button class="modal-close" id="modal-close-dynamic-error">✕</button></div><div style="padding: 2rem; text-align: center;">Error: ${error.message}</div></div>`;
                document.getElementById('modal-close-dynamic-error')?.addEventListener('click', () => closeModal(modalDetalle));
            }
        }

        // --- ASIGNACIÓN DE EVENTOS ---
        
        // Evento para los botones Ver Detalle
        tablaHistorial?.addEventListener('click', (event) => {
            if (event.target.matches('.btn-ver-detalle')) {
                const ventaId = event.target.dataset.ventaId;
                if (ventaId) {
                    fetchAndShowSaleDetails(ventaId);
                }
            }
        });

        // Cierra el modal si se hace clic en el fondo oscuro
        modalDetalle?.addEventListener('click', (event) => {
            if (event.target === modalDetalle) {
                closeModal(modalDetalle);
            }
        });
        
        // Cierra el modal si se presiona la tecla 'Escape'
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && modalDetalle?.classList.contains('is-visible')) {
                closeModal(modalDetalle);
            }
        });
        
  
    });
})();