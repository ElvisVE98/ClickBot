document.addEventListener('DOMContentLoaded', function() {
    // 1. Referencias a elementos del DOM
    const btnEditar = document.getElementById('btn-editar-stock');
    const btnGuardar = document.getElementById('btn-guardar-stock');
    const btnCancelar = document.getElementById('btn-cancelar-stock');
    const checkAll = document.getElementById('select-all-inventario');
    const searchInput = document.getElementById('busqueda-inventario');
    const tablaBody = document.getElementById('tbody-inventario');

    
    function getCookie(name) {
        const v = document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)');
        return v ? v.pop() : '';
    }

    function showToast(message, type = 'success') {
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.textContent = message;
        document.body.appendChild(el);
        requestAnimationFrame(() => el.classList.add('show'));
        setTimeout(() => {
            el.classList.remove('show');
            setTimeout(() => el.remove(), 300);
        }, 3000);
    }

    // 3. Lógica de Búsqueda
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            const query = searchInput.value.toLowerCase().trim();
            tablaBody.querySelectorAll('tr').forEach(row => {                
                const nombreProducto = row.querySelector('td[data-label="Producto"]')?.textContent.toLowerCase() || '';
                if (nombreProducto.includes(query)) {
                    row.style.display = '';
                } else {
                    row.style.display = 'none';
                }
            });
        });
    }

    // 4. Lógica Seleccionar Todo
    if (checkAll) {
        checkAll.addEventListener('change', function() {
            const checkboxes = document.querySelectorAll('.seleccion-inventario');
            checkboxes.forEach(chk => {
                chk.checked = checkAll.checked;
            });
        });
    }

    // 5. BOTÓN EDITAR con Checkboxes
    if (btnEditar) {
        btnEditar.addEventListener('click', function() {
            const seleccionados = document.querySelectorAll('.seleccion-inventario:checked');

            if (seleccionados.length === 0) {
                showToast('Selecciona al menos un producto para editar.', 'error');
                return;
            }

            let filasEditadasCount = 0;

            seleccionados.forEach(checkbox => {
                const fila = checkbox.closest('tr');
                
                
                const celdaStock = fila.querySelector('td[data-label="Stock Actual"]');
                
                
                if (!celdaStock || fila.classList.contains('fila-editada')) return;

                
                let valorActual = 0;
                const spanBadge = celdaStock.querySelector('span');
                
                if (spanBadge && spanBadge.dataset.valor) {
                    valorActual = spanBadge.dataset.valor; 
                } else {
                    
                    valorActual = celdaStock.textContent.replace(/[^0-9-]/g, '');
                }
                valorActual = parseInt(valorActual) || 0;

                
                celdaStock.innerHTML = `
                    <input type="number" 
                           class="input-stock-nuevo" 
                           value="${valorActual}" 
                           min="0" 
                           step="1"
                           style="width: 80px; padding: 5px; text-align: center; border: 2px solid var(--color-primary); border-radius: 4px;">
                `;

                fila.classList.add('fila-editada');
                checkbox.disabled = true; 
                filasEditadasCount++;
            });

            if (filasEditadasCount > 0) {
                btnEditar.style.display = 'none';
                btnGuardar.style.display = 'inline-flex';
                btnCancelar.style.display = 'inline-flex';
            }
        });
    }

    // 6. BOTÓN CANCELAR
    if (btnCancelar) {
        btnCancelar.addEventListener('click', function() {
            if(confirm("¿Cancelar la edición? Se perderán los cambios no guardados.")) {
                window.location.reload();
            }
        });
    }

    // 7. BOTÓN GUARDAR 
if (btnGuardar) {
        btnGuardar.addEventListener('click', async function() {
            const filasEditadas = document.querySelectorAll('tr.fila-editada');
            if (filasEditadas.length === 0) return;

            btnGuardar.disabled = true;
            const textoOriginal = btnGuardar.innerHTML;
            btnGuardar.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Guardando...';

            const promesas = [];

            filasEditadas.forEach(fila => {
                const idInventario = fila.dataset.inventarioId; 
                const input = fila.querySelector('.input-stock-nuevo');
                
                if (idInventario && input) {
                    const nuevoStock = parseInt(input.value) || 0;
                    
                    // --- AQUÍ ESTABA EL ERROR, YA ESTÁ CORREGIDO ---
                    const promesa = fetch(`/api/inventario/ajustar_stock/${idInventario}/`, {
                        method: 'POST',
                        body: JSON.stringify({ stock: nuevoStock }),
                        headers: {
                            'X-CSRFToken': getCookie('csrftoken'),
                            'Content-Type': 'application/json'
                        }
                    }).then(async resp => {
                        const data = await resp.json();
                        if (!resp.ok || !data.success) throw new Error(data.error || 'Error');
                        return data;
                    });
                    
                    promesas.push(promesa);
                }
            });

            try {
                await Promise.all(promesas);
                showToast('Stock actualizado correctamente ', 'success');
                setTimeout(() => window.location.reload(), 1000);
            } catch (error) {
                console.error(error);
                showToast('Error al guardar: ' + error.message, 'error');
                btnGuardar.disabled = false;
                btnGuardar.innerHTML = textoOriginal;
            }
        });
    }
});



