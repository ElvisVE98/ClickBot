
//Formatear a peso chileno 
function formatearPeso(n) {
    return '$' + Math.round(Number(n) || 0).toLocaleString('es-CL');
}

function getCookie(name) {
  const v = document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)');
  return v ? v.pop() : '';
}
function normalize3(s) {
  if (!s) return 'XXX';
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  s = s.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return (s + 'XXX').slice(0, 3);
}
function parseSkuSuffix(sku) {
  const m = (sku || '').match(/(\d+)\s*$/);
  return m ? parseInt(m[1], 10) : 0;
}
function formatSuffix(n) { return String(n).padStart(3, '0'); }
function nextSuffixFromTable() {
  let maxN = 0;
  document.querySelectorAll('#tbody-productos tr td:nth-child(3)').forEach(td => {
    const skuText = td.textContent.trim();
    if (skuText && skuText !== 'Sin productos') {
      const n = parseSkuSuffix(skuText);
      if (!isNaN(n) && n > maxN) maxN = n;
    }
  });
  document.querySelectorAll('.fila-nueva .input-sku').forEach(inp => {
    const skuText = inp.value.trim();
    if (skuText) {
      const n = parseSkuSuffix(skuText);
      if (!isNaN(n) && n > maxN) maxN = n;
    }
  });
  return maxN + 1;
}

// ===================== =====================
function limpiarMoneda(valor) {
  if (valor === null || valor === undefined) return '0';
  return valor.toString().replace(/[.\s]/g, '').replace(',', '.').replace(/[^0-9.\-]/g, '');
}
function createToastEl(message, type = 'success') {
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
function showToast(msg, type = 'success') { createToastEl(msg, type); }

// =================== Búsqueda ====================
document.addEventListener('DOMContentLoaded', function () {
  const search = document.getElementById('busqueda-producto');
  if (!search) return;
  search.addEventListener('input', () => {
    const val = (search.value || '').trim().toLowerCase();
    document.querySelectorAll('#tbody-productos tr').forEach(row => {
      const nombre = row.querySelectorAll('td')[1]?.textContent?.toLowerCase() || '';
      row.style.display = nombre.includes(val) ? '' : 'none';
    });
  });
});




document.addEventListener('DOMContentLoaded', function() {
    // Lógica para "Seleccionar Todo" en Productos
    const checkAll = document.getElementById('select-all-productos');
    if (checkAll) {
        checkAll.addEventListener('change', function() {
            const checkboxes = document.querySelectorAll('.seleccion-eliminar');
            checkboxes.forEach(chk => {
                chk.checked = checkAll.checked;
            });
        });
    }
});


// ========== Agregar fila editable  ===========
function ensureEditorRow() {
  const tbody = document.getElementById('tbody-productos');
  if (!tbody) return;
  if (tbody.querySelector('.fila-nueva')) return;

  const tr = document.createElement('tr');
  tr.className = 'fila-nueva';

  const catTpl  = document.getElementById('tmpl-categorias').cloneNode(true);
  const provTpl = document.getElementById('tmpl-proveedores').cloneNode(true);
  catTpl.removeAttribute('id');  catTpl.style.display = '';
  provTpl.removeAttribute('id'); provTpl.style.display = '';
  provTpl.style.width = '160px';

  tr.innerHTML = `
    <td></td>
    <td><input type="text" class="input-nombre" placeholder="Nombre" style="width:160px"></td>
    <td><input type="text" class="input-sku" placeholder="SKU auto" readonly style="width:140px;background:var(--color-surface)"></td>
    <td class="celda-cat"></td>
    <td><input type="number" class="input-precio" step="0.01" min="0" value="0.00" style="width:100px"></td>
    <td><input type="number" class="input-costo"  step="0.01" min="0" value="0.00" style="width:100px"></td>
    <td class="celda-prov"></td>
    <td><input type="number" class="input-stock" step="1" min="0" value="0" style="width:70px" ></td>  
    <td><input type="number" class="input-repo" step="1" min="0" value="0" style="width:70px"></td>  
    
  `;
  tr.querySelector('.celda-cat').appendChild(catTpl);
  tr.querySelector('.celda-prov').appendChild(provTpl);
  tbody.prepend(tr);

  const fixedSuffix = nextSuffixFromTable();
  tr.dataset.previewSuffix = String(fixedSuffix);

  const nombreInp = tr.querySelector('.input-nombre');
  const catSel    = tr.querySelector('.celda-cat select');
  const skuInp    = tr.querySelector('.input-sku');

  function refreshSkuPreview() {
    const p1 = normalize3(nombreInp.value);
    const txtCat = catSel.options[catSel.selectedIndex]?.text || '';
    const p2 = normalize3(txtCat);
    const suffix = formatSuffix(parseInt(tr.dataset.previewSuffix, 10) || fixedSuffix);
    skuInp.value = `${p1}-${p2}-${suffix}`;
  }

  nombreInp.addEventListener('input', refreshSkuPreview);
  catSel.addEventListener('change',   refreshSkuPreview);
  refreshSkuPreview();
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('agregar-producto')?.addEventListener('click', (e) => {
    e.preventDefault();
    ensureEditorRow();



document.getElementById('agregar-producto').style.display = 'none';
    document.getElementById('editar-productos').style.display = 'none';
    document.getElementById('eliminar-productos').style.display = 'none';
    
    // Mostrar el botón cancelar 
  document.getElementById('cancelar-edicion').style.display = 'inline-block';

  });
});
















// ============== Guardar a la BD =============
let isSaving = false;

async function guardarCambios() {
  if (isSaving) return;
  isSaving = true;

  const btn = document.getElementById('guardar-producto');
  if (btn) btn.disabled = true;

  try {
    const filaNueva = document.querySelector('.fila-nueva');
    if (filaNueva) await guardarFilaNueva(filaNueva);

    const filasEditadas = document.querySelectorAll('.fila-editada');
    if (filasEditadas.length > 0) await guardarFilasEditadas(filasEditadas);

    if (!filaNueva && filasEditadas.length === 0) throw new Error('No hay cambios para guardar');

    showToast('Guardado con éxito ', 'success');
    setTimeout(() => window.location.assign('/productos'), 600);
  } catch (e) {
    console.error('Error al guardar:', e);
    showToast('Error: ' + (e.message || 'desconocido'), 'error');
  } finally {
    isSaving = false;
    const btn2 = document.getElementById('guardar-producto');
    if (btn2) btn2.disabled = false;
  }
}

async function guardarFilaNueva(fila) {
  const card = document.getElementById('card-productos');
  const url = new URL(card.dataset.urlCrear, window.location.origin).toString();

  const nombre = fila.querySelector('.input-nombre')?.value?.trim() || '';
  const sku    = fila.querySelector('.input-sku')?.value?.trim() || '';
  const catSel = fila.querySelector('.celda-cat select');
  const provSel= fila.querySelector('.celda-prov select');
  let precio = fila.querySelector('.input-precio')?.value || '0';
  let costo  = fila.querySelector('.input-costo')?.value || '0';
  const stock = fila.querySelector('.input-stock')?.value || '0';
  const repo   = fila.querySelector('.input-repo')?.value || '0';


  

  precio = limpiarMoneda(precio);
  costo = limpiarMoneda(costo);

  const fd = new FormData();
  fd.append('nombreproducto', nombre);
  fd.append('categoria', catSel?.value || '');
  fd.append('proveedor', provSel?.value || '');
  fd.append('sku', sku);
  fd.append('preciounitario', precio);
  fd.append('costounitario', costo);
  fd.append('stockinicial', stock);
  fd.append('puntoreposicion', repo);


  

  const resp = await fetch(url, {
    method: 'POST',
    body: fd,
    credentials: 'same-origin',
    headers: { 'X-CSRFToken': getCookie('csrftoken'), 'Accept': 'application/json' }
  });

  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = await resp.json();
  if (!data?.ok) throw new Error(data?.error || 'Error al crear producto');
}

async function guardarFilasEditadas(filas) {
  const promises = [];
  for (const fila of filas) {
    const productoId = fila.querySelector('td[data-id]')?.dataset.id;

    
    let nombre = extraerValorCelda(fila, 1);
    let sku = extraerValorCelda(fila, 2);
    let categoria = extraerValorCelda(fila, 3);
    let precio = extraerValorCelda(fila, 4);
    let costo = extraerValorCelda(fila, 5);
    let proveedor = extraerValorCelda(fila, 6);
    let repo = extraerValorCelda(fila, 8);

    const catSelect = fila.querySelector('td:nth-child(4) select');
    const provSelect = fila.querySelector('td:nth-child(7) select');
    if (catSelect) categoria = catSelect.value;
    if (provSelect) proveedor = provSelect.value;

    precio = limpiarMoneda(precio);
    costo = limpiarMoneda(costo);

    const fd = new FormData();
    fd.append('nombreproducto', nombre);
    fd.append('sku', sku);
    fd.append('categoria', categoria);
    fd.append('proveedor', proveedor);
    fd.append('preciounitario', precio);
    fd.append('costounitario', costo);
    fd.append('puntoreposicion', repo);

    const p = fetch(`/productos/editar/${productoId}/`, {
      method: 'POST',
      body: fd,
      credentials: 'same-origin',
      headers: { 'X-CSRFToken': getCookie('csrftoken'), 'Accept': 'application/json' }
    }).then(async resp => {
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (!data?.ok) throw new Error(`Error al actualizar producto ${productoId}: ${data?.error || 'desconocido'}`);
      return productoId;
    });
    promises.push(p);
  }
 
  await Promise.all(promises);
}

function extraerValorCelda(fila, indice) {
  const celda = fila.querySelectorAll('td')[indice];
  if (!celda) return '';
  const input = celda.querySelector('input');
  const select = celda.querySelector('select');
  if (input) return (input.value || '').toString().trim();
  if (select) return (select.options[select.selectedIndex]?.text || '').toString().trim();
  return (celda.textContent || '').toString().trim();
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('guardar-producto')?.addEventListener('click', (e) => {
    e.preventDefault();
    guardarCambios();
  });
});


let datosOriginales = new Map();




document.addEventListener('DOMContentLoaded', function() {
  const btnEditar = document.getElementById('editar-productos');
  const btnCancelar = document.getElementById('cancelar-edicion');
  

if (btnEditar) {
    btnEditar.addEventListener('click', function() {
      

      const seleccionados = document.querySelectorAll('#tbody-productos .seleccion-eliminar:checked');

    
      if (seleccionados.length === 0) {
        showToast('Selecciona al menos un producto para editar.', 'error');
        return; 
      }

      guardarDatosOriginales();

      seleccionados.forEach(checkbox => {
        const row = checkbox.closest('tr'); 
        if (row && !row.classList.contains('fila-editada')) {
          makeRowEditable(row);
          row.classList.add('fila-editada');
        }
      });
      
      
      btnEditar.style.display = 'none';
      btnCancelar.style.display = 'inline-block';
      
      
      showToast(`Modo edición activado para ${seleccionados.length} producto(s).`, 'success');
    });
  }


  if (btnCancelar) {
    btnCancelar.addEventListener('click', function() {
      if (confirm('¿Cancelar edición? Se perderán todos los cambios.')) {
        cancelarEdicion();
      }
    });
  }








  

  const btnEliminar = document.getElementById('eliminar-productos');
  if (btnEliminar) {
    btnEliminar.addEventListener('click', function() {
      const checks = document.querySelectorAll('.seleccion-eliminar:checked');
      if (checks.length === 0) { showToast('Selecciona productos a eliminar', 'error'); return; }
      if (!confirm('¿Eliminar productos seleccionados?')) return;
      checks.forEach(chk => chk.closest('tr').remove());
      showToast('Eliminado (sólo en vista)');
    });
  }
});

function guardarDatosOriginales() {
  datosOriginales.clear();
  document.querySelectorAll('#tbody-productos tr:not(.fila-nueva)').forEach(row => {
    const cells = row.querySelectorAll('td');
    const rowId = cells[1]?.dataset.id;
    if (rowId) {
      datosOriginales.set(rowId, {
        nombre: cells[1]?.textContent?.trim() || '',
        sku: cells[2]?.textContent?.trim() || '',
        categoria: cells[3]?.textContent?.trim() || '',
        precio: cells[4]?.textContent?.trim() || '',
        costo: cells[5]?.textContent?.trim() || '',
        proveedor: cells[6]?.textContent?.trim() || '',
        stock: cells[7]?.textContent?.trim() || '0',
        repo: cells[8]?.textContent?.trim() || ''

        
      });
    }
  });
}

function cancelarEdicion() {
  const btnEditar = document.getElementById('editar-productos');
  const btnCancelar = document.getElementById('cancelar-edicion');
  const btnAgregar = document.getElementById('agregar-producto');  
  const btnEliminar = document.getElementById('eliminar-productos');

  document.querySelectorAll('#tbody-productos tr.fila-editada').forEach(row => {
    const cells = row.querySelectorAll('td');
    const rowId = cells[1]?.dataset.id;
    if (rowId && datosOriginales.has(rowId)) {
      const original = datosOriginales.get(rowId);
      cells[1].textContent = original.nombre;
      cells[2].textContent = original.sku;
      cells[3].textContent = original.categoria;
      cells[4].textContent = original.precio;
      cells[5].textContent = original.costo;
      cells[6].textContent = original.proveedor;
      cells[7].textContent = original.stock;
      cells[8].textContent = original.repo;
      
      
      cells.forEach(cell => {
        cell.contentEditable = false;
        cell.style.background = '';
        cell.style.outline = '';
        cell.style.fontStyle = '';
        cell.title = '';
      });
    }
    row.classList.remove('fila-editada');
  });

  const filaNueva = document.querySelector('.fila-nueva');
  if (filaNueva) filaNueva.remove();



  btnEditar.style.display = 'inline-block';
  btnEditar.disabled = false;


if (btnAgregar) btnAgregar.style.display = 'inline-block'; 
if (btnEliminar) btnEliminar.style.display = 'inline-block';

  btnCancelar.style.display = 'none';
  datosOriginales.clear();

  showToast('Edición cancelada', 'success');
}





function makeRowEditable(row) {
  const cells = row.querySelectorAll('td');
  if (cells[1]) {
    cells[1].contentEditable = true;
  }
  if (cells[2]) {
    cells[2].title = 'SKU se actualiza automáticamente';
  }
  if (cells[3]) {
    const currentValue = cells[3].textContent.trim();
    const select = createCategorySelect(currentValue);
    cells[3].innerHTML = '';
    cells[3].appendChild(select);
  }
  if (cells[4]) {
    const currentValue = cells[4].textContent.trim().replace(/[^0-9.,-]/g, '');
    cells[4].innerHTML = `<input type="number" value="${currentValue}" step="0.01" min="0" style="width:100%;background:transparent;border:none;">`;
  }
  if (cells[5]) {
    const currentValue = cells[5].textContent.trim().replace(/[^0-9.,-]/g, '');
    cells[5].innerHTML = `<input type="number" value="${currentValue}" step="0.01" min="0" style="width:100%;background:transparent;border:none;">`;
    }
  if (cells[6]) {
    const currentValue = cells[6].textContent.trim();
    const select = createProviderSelect(currentValue);
    cells[6].innerHTML = '';
    cells[6].appendChild(select);
  }

    if (cells[7]) { 
    const currentValue = cells[7].textContent.trim().replace(/[^0-9.-]/g, '');
    cells[7].innerHTML = `<input type="number" value="${currentValue}" step="1" min="0" style="width:100%;background:transparent;border:none;">`;
    cells[7].title = 'El stock se edita desde la página de Inventario';
  }

  if (cells[8]) {
    const currentValue = cells[8].textContent.trim().replace(/[^0-9.-]/g, '');
    cells[8].innerHTML = `<input type="number" value="${currentValue}" step="1" min="0" style="width:100%;background:transparent;border:none;">`;

  }




  setupSkuAutoUpdate(row);
}

function setupSkuAutoUpdate(row) {
  const cells = row.querySelectorAll('td');
  const nombreCell = cells[1];
  const skuCell = cells[2];
  const categoriaSelect = cells[3]?.querySelector('select');
  if (!nombreCell || !skuCell || !categoriaSelect) return;

  const skuActual = skuCell.textContent.trim();
  const correlativoActual = parseSkuSuffix(skuActual);

  function actualizarSku() {
    const nuevoNombre = nombreCell.textContent?.trim() || '';
    const nuevaCategoria = categoriaSelect.options[categoriaSelect.selectedIndex]?.text?.trim() || '';
    if (nuevoNombre && nuevaCategoria) {
      const p1 = normalize3(nuevoNombre);
      const p2 = normalize3(nuevaCategoria);
      const nuevoSku = `${p1}-${p2}-${formatSuffix(correlativoActual)}`;
      skuCell.textContent = nuevoSku;
      console.log(`SKU actualizado: ${skuActual} → ${nuevoSku}`);
    }
  }

  nombreCell.addEventListener('input', actualizarSku);
  nombreCell.addEventListener('blur', actualizarSku);
  categoriaSelect.addEventListener('change', actualizarSku);
}

function createCategorySelect(currentValue) {
  const select = document.getElementById('tmpl-categorias').cloneNode(true);
  select.removeAttribute('id');
  select.style.display = '';
  select.style.width = '100%';
  select.style.background = 'solid';
  select.style.border = 'none';
  for (let option of select.options) {
    if (option.text === currentValue) { option.selected = true; break; }
  }
  return select;
}

function createProviderSelect(currentValue) {
  const select = document.getElementById('tmpl-proveedores').cloneNode(true);
  select.removeAttribute('id');
  select.style.display = '';
  select.style.width = '100%';
  select.style.background = 'solid';
  select.style.border = 'none';
  for (let option of select.options) {
    if (option.text === currentValue) { option.selected = true; break; }
  }
  return select;
}
