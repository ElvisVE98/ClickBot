(() => {

// =====================
//      UTILIDADES
// =====================

/**
 * @param {string} name 
 * @returns {string} 
 */


function getCookie(name) {
  const v = document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)');
  return v ? v.pop() : '';
}

function createToastEl(message, type = 'success') {
  const el = document.createElement('div');
  // Esta línea es la clave: añade las clases CSS
  el.className = `toast ${type}`; 
  el.textContent = message;
  document.body.appendChild(el);
  
  // Esto maneja la animación de entrada
  requestAnimationFrame(() => el.classList.add('show'));
  
  // Esto maneja la animación de salida y eliminación
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, 3000);
}

function showToast(msg, type = 'success') { 
  createToastEl(msg, type); 
}

document.addEventListener('DOMContentLoaded', () => {
  const p = new URLSearchParams(window.location.search);
  const ok = p.get('ok');
  if (ok === '1') showToast('Proveedor guardado con éxito ');
  if (ok === '2') showToast('Proveedor modificado con éxito ');
  if (ok) window.history.replaceState(null, '', window.location.pathname);
});


// =====================
//      BÚSQUEDA
// =====================
document.addEventListener('DOMContentLoaded', function () {
  const search = document.getElementById('busqueda-proveedor');
  if (!search) return;
  search.addEventListener('input', () => {
    const val = (search.value || '').trim().toLowerCase();
    document.querySelectorAll('#tbody-proveedores tr').forEach(row => {
      const nombre = row.querySelectorAll('td')[1]?.textContent?.toLowerCase() || ''; 
      row.style.display = nombre.includes(val) ? '' : 'none';
    });
  });
});

// =======================================
// AGREGAR NUEVA FILA EDITABLE
// =======================================
function ensureEditorRow() {
  const tbody = document.getElementById('tbody-proveedores');
  if (!tbody) return;
  

  if (tbody.querySelector('.fila-nueva')) return;

  const tr = document.createElement('tr');
  tr.className = 'fila-nueva';
  tr.innerHTML = `
    <td></td>
    <td><input type="text" class="input-nombre-proveedor" placeholder="Nombre Proveedor" required style="width:100%"></td>
    <td><input type="text" class="input-contacto" placeholder="Contacto" style="width:100%"></td>
    <td><input type="tel" class="input-telefono" placeholder="Teléfono" style="width:100%"></td>
    <td><input type="email" class="input-email" placeholder="Email" style="width:100%"></td>
    <td><input type="text" class="input-condiciones-pago" placeholder="Condiciones Pago" style="width:100%"></td>
  `;
  tbody.prepend(tr); 
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-agregar-proveedor')?.addEventListener('click', (e) => {
    e.preventDefault();
    ensureEditorRow();

    document.getElementById('btn-agregar-proveedor').style.display = 'none';
    document.getElementById('btn-editar-proveedor').style.display = 'none';
    document.getElementById('btn-eliminar-proveedor').style.display = 'none';

    document.getElementById('btn-cancelar-edicion').style.display = 'inline-block'


  });
});





//seleccionar todo con el checkbox
document.addEventListener('DOMContentLoaded', function() {
    
    const checkAll = document.getElementById('select-all-proveedores');
    if (checkAll) {
        checkAll.addEventListener('change', function() {
            
            const checkboxes = document.querySelectorAll('.seleccion-eliminar');
            checkboxes.forEach(chk => {
                chk.checked = checkAll.checked;
            });
        });
    }
});




// =======================================
// GUARDAR CAMBIOS 
// =======================================
let isSaving = false;

async function guardarCambiosProveedores() {
  if (isSaving) return;
  isSaving = true;

  const btn = document.getElementById('btn-guardar-proveedor');
  if (btn) btn.disabled = true;

  try {
    let cambiosRealizados = false;

    // Guardar fila nueva si existe
    const filaNueva = document.querySelector('.fila-nueva');
    if (filaNueva) {
      await guardarFilaNuevaProveedor(filaNueva);
      cambiosRealizados = true;
    }

    // Guardar filas editadas
    const filasEditadas = document.querySelectorAll('#tbody-proveedores tr.fila-editada');
    if (filasEditadas.length > 0) {
      await guardarFilasEditadasProveedores(filasEditadas);
      cambiosRealizados = true;
    }

    if (!cambiosRealizados) {
      throw new Error('No hay cambios para guardar.');
    }

    showToast('Proveedores guardados con éxito ');
   
    setTimeout(() => window.location.assign('/clientes/?ok=1'), 600); 
  } catch (e) {
    console.error('Error al guardar proveedores:', e);
    showToast('Error: ' + (e.message || 'Ocurrió un error desconocido.'), 'error');
    isSaving = false;
    const btn2 = document.getElementById('btn-guardar-proveedor');
    if (btn2) btn2.disabled = false;
  }
}

// Guardar fila nueva de proveedor
async function guardarFilaNuevaProveedor(fila) {
  const urlCrear = `/proveedores/crear/`; 

  const nombre = fila.querySelector('.input-nombre-proveedor')?.value?.trim() || '';
  const contacto = fila.querySelector('.input-contacto')?.value?.trim() || '';
  const telefono = fila.querySelector('.input-telefono')?.value?.trim() || '';
  const email = fila.querySelector('.input-email')?.value?.trim() || '';
  const condicionespago = fila.querySelector('.input-condiciones-pago')?.value?.trim() || '';

  if (!nombre) {
    throw new Error('El nombre del proveedor es obligatorio para crear uno nuevo.');
  }

  const payload = {
    nombreproveedor: nombre,
    contacto: contacto,
    telefono: telefono,
    email: email,
    condicionespago: condicionespago,
  };

  const resp = await fetch(urlCrear, {
    method: 'POST',
    body: JSON.stringify(payload), 
    credentials: 'same-origin',
    headers: { 
      'X-CSRFToken': getCookie('csrftoken'), 
      'Content-Type': 'application/json', 
      'Accept': 'application/json' 
    }
  });

  const data = await resp.json();
  if (!data?.success) throw new Error(data?.error || 'Error al crear proveedor');
}

// Guardar filas editadas de proveedores
async function guardarFilasEditadasProveedores(filas) {
  const csrftoken = getCookie('csrftoken');

  for (const fila of filas) {
    const proveedorId = fila.dataset.id; 
    if (!proveedorId) continue;

    const nombre = fila.querySelector('.input-nombre-proveedor')?.value?.trim() || '';
    const contacto = fila.querySelector('.input-contacto')?.value?.trim() || '';
    const telefono = fila.querySelector('.input-telefono')?.value?.trim() || '';
    const email = fila.querySelector('.input-email')?.value?.trim() || '';
    const condicionespago = fila.querySelector('.input-condiciones-pago')?.value?.trim() || '';

    const payload = {
      nombreproveedor: nombre,
      contacto: contacto,
      telefono: telefono,
      email: email,
      condicionespago: condicionespago,
    };
    
    
    if (!huboCambiosEnFilaProveedor(fila, payload)) {
        continue; 
    }

    const resp = await fetch(`/proveedores/editar/${proveedorId}/`, {
      method: 'POST',
      body: JSON.stringify(payload), 
      credentials: 'same-origin',
      headers: { 
        'X-CSRFToken': csrftoken, 
        'Content-Type': 'application/json',
        'Accept': 'application/json' 
      }
    });

    const data = await resp.json();
    if (!data?.success) throw new Error(`Error al actualizar proveedor ${proveedorId}: ${data?.error}`);
  }
}


function huboCambiosEnFilaProveedor(fila, nuevosDatos) {
    const datosOriginalesFila = datosOriginales.get(fila.dataset.id);
    if (!datosOriginalesFila) return true;

    
    return (
        (datosOriginalesFila.nombreproveedor || '') !== (nuevosDatos.nombreproveedor || '') ||
        (datosOriginalesFila.contacto || '') !== (nuevosDatos.contacto || '') ||
        (datosOriginalesFila.telefono || '') !== (nuevosDatos.telefono || '') ||
        (datosOriginalesFila.email || '') !== (nuevosDatos.email || '') ||
        (datosOriginalesFila.condicionespago || '') !== (nuevosDatos.condicionespago || '')
    );
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-guardar-proveedor')?.addEventListener('click', (e) => {
    e.preventDefault();
    guardarCambiosProveedores();
  });
});

// =======================================
// EDICIÓN EN LÍNEA Y CANCELAR 
// =======================================
let datosOriginales = new Map(); 

document.addEventListener('DOMContentLoaded', function() {
  const btnEditar = document.getElementById('btn-editar-proveedor');
  const btnCancelar = document.getElementById('btn-cancelar-edicion');
  



  if (btnEditar) {
    btnEditar.addEventListener('click', function() {
      

      const seleccionados = document.querySelectorAll('#tbody-proveedores .seleccion-eliminar:checked');

      if (seleccionados.length === 0) {
        showToast('Selecciona al menos un proveedor para editar.', 'error');
        return; 
      }
      
      guardarDatosOriginalesProveedores();
      
      seleccionados.forEach(checkbox => {
        const row = checkbox.closest('tr'); 
        if (row && !row.classList.contains('fila-editada')) {
          makeRowEditableProveedor(row); 
          row.classList.add('fila-editada');
        }
      });
      

      const filaNueva = document.querySelector('.fila-nueva');
      if(filaNueva) filaNueva.style.display = 'none';

      
      btnEditar.style.display = 'none';
      btnCancelar.style.display = 'inline-block';
      
      showToast('Modo edición activado. Modifica y presiona 💾 o ❌ para cancelar', 'success');
    });
  }



  if (btnCancelar) {
    btnCancelar.addEventListener('click', function() {
      if (confirm('¿Cancelar edición? Se perderán todos los cambios no guardados.')) {
        cancelarEdicionProveedores();
      }
    });
  }

  // =======================================
  // ELIMINAR PROVEEDOR 
  // =======================================
  const btnEliminar = document.getElementById('btn-eliminar-proveedor');
  if (btnEliminar) {
    btnEliminar.addEventListener('click', async function() {

      const seleccionados = document.querySelectorAll('.seleccion-eliminar:checked');


      if (seleccionados.length === 0) {
        showToast('Selecciona un proveedor para eliminar.', 'error');
        return;
      }


      
      //const proveedorNombre = seleccionado.closest('tr').cells[1].textContent;

      if (!confirm(`¿Estás seguro de que quieres eliminar a "${seleccionados.length}"? Esta acción es irreversible.`)) {
        return;
      }

      btnEliminar.disabled = true;

      for (const item of seleccionados) {

        const proveedorId = item.closest('tr').dataset.id;

      try {
        const response = await fetch(`/proveedores/eliminar/${proveedorId}/`, {
          method: 'POST',
          headers: {
            'X-CSRFToken': getCookie('csrftoken'),
            'Content-Type': 'application/json' 
          },
          body: JSON.stringify({}) 
        });
        const data = await response.json();
        if (!data.success) throw new Error(data.error);

        showToast(data.message, 'success');
        item.closest('tr').remove();
        
      } catch (error) {
        console.error("Error al eliminar proveedor:", error);
        showToast(`Error al eliminar ID ${proveedorId}: ` + error.message, 'error');
      }
    }


        if (document.querySelectorAll('#tbody-proveedores tr').length === 0) {            
            document.getElementById('tbody-proveedores').innerHTML = `
                <tr><td colspan="6" style="text-align:center;color:#888;">No hay proveedores registrados</td></tr>
            `;
        }   

      btnEliminar.disabled = false;
    
    });
  }
});


// ============== Guardar datos originales para cancelar edición ==============
function guardarDatosOriginalesProveedores() {
  datosOriginales.clear();
  document.querySelectorAll('#tbody-proveedores tr:not(.fila-nueva)').forEach(row => {
    const cells = row.querySelectorAll('td');
    const rowId = row.dataset.id; 
    
    if (rowId) {
      datosOriginales.set(rowId, {
        nombreproveedor: cells[1]?.textContent?.trim() || '',
        contacto: cells[2]?.textContent?.trim() || '',
        telefono: cells[3]?.textContent?.trim() || '',
        email: cells[4]?.textContent?.trim() || '',
        condicionespago: cells[5]?.textContent?.trim() || '',
      });
    }
  });
}

// ============== Cancelar edición de proveedores ==============
function cancelarEdicionProveedores() {
  const btnEditar = document.getElementById('btn-editar-proveedor');
  const btnCancelar = document.getElementById('btn-cancelar-edicion');
  const btnAgregar = document.getElementById('btn-agregar-proveedor');  
  const btnEliminar = document.getElementById('btn-eliminar-proveedor');
  

  document.querySelectorAll('#tbody-proveedores tr.fila-editada').forEach(row => {
    const rowId = row.dataset.id;
    if (rowId && datosOriginales.has(rowId)) {
      const datosOriginalesRow = datosOriginales.get(rowId);
      const cells = row.querySelectorAll('td');
      

      cells[1].innerHTML = datosOriginalesRow.nombreproveedor;
      cells[2].innerHTML = datosOriginalesRow.contacto;
      cells[3].innerHTML = datosOriginalesRow.telefono;
      cells[4].innerHTML = datosOriginalesRow.email;
      cells[5].innerHTML = datosOriginalesRow.condicionespago;
    }
    row.classList.remove('fila-editada');
  });
  
  // Remover fila nueva si existe
  const filaNueva = document.querySelector('.fila-nueva');
  if (filaNueva) {filaNueva.remove();
  }

  const filaCreacionOculta = document.querySelector('.fila-nueva');
  if(filaCreacionOculta) filaCreacionOculta.style.display = '';



  if (btnEditar) {
      btnEditar.style.display = 'inline-block';
      btnEditar.disabled = false; 
  }
  if (btnAgregar) btnAgregar.style.display = 'inline-block'; // Mostrar Agregar
  if (btnEliminar) btnEliminar.style.display = 'inline-block'; // Mostrar Eliminar
  
  if (btnCancelar) btnCancelar.style.display = 'none'; // Ocultar Cancelar



  
  // Restaurar visibilidad de botones
  btnEditar.style.display = 'inline-block';
  btnEditar.disabled = false; 
  btnCancelar.style.display = 'none';
  
  // Limpiar datos originales
  datosOriginales.clear();
  
  showToast('Edición cancelada', 'success');
}

// Hacer fila de proveedor editable
function makeRowEditableProveedor(row) {
  const cells = row.querySelectorAll('td');
  

  const cellMappers = [
    { class: 'input-nombre-proveedor', type: 'text', placeholder: 'Nombre Proveedor', colIndex: 1, required: true },
    { class: 'input-contacto', type: 'text', placeholder: 'Contacto', colIndex: 2 },
    { class: 'input-telefono', type: 'tel', placeholder: 'Teléfono', colIndex: 3 },
    { class: 'input-email', type: 'email', placeholder: 'Email', colIndex: 4 },
    { class: 'input-condiciones-pago', type: 'text', placeholder: 'Condiciones Pago', colIndex: 5 },
  ];

  cellMappers.forEach(mapper => {
    const cell = cells[mapper.colIndex];
    if (cell) {
      const currentValue = cell.textContent.trim();
      const input = document.createElement('input');
      input.type = mapper.type;
      input.className = mapper.class;
      input.value = currentValue;
      input.placeholder = mapper.placeholder;
      input.required = mapper.required || false; 

      cell.innerHTML = ''; 
      cell.appendChild(input);
      
    }
  });
}

})(); 
