// static/js/configuracion.js
document.addEventListener('DOMContentLoaded', () => {

 
  const getCookie = (name) => {
    const m = document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)');
    return m ? decodeURIComponent(m.pop()) : '';
  };

  const getCsrfToken = () =>
    document.querySelector('input[name="csrfmiddlewaretoken"]')?.value || getCookie('csrftoken') || '';

  const csrfToken = getCsrfToken();

  const toastOk  = (msg) => window.Swal ? Swal.fire({icon:'success',title:'OK',text:msg,timer:1800,showConfirmButton:false}) : alert(msg);
  const toastErr = (msg) => window.Swal ? Swal.fire({icon:'error',title:'Error',text:msg}) : alert('Error: '+msg);

  // ===============================
  // LÓGICA 1: TABS
  // ===============================
  const navLinks = document.querySelectorAll('.settings-nav .nav-item');
  const contentSections = document.querySelectorAll('.settings-content-wrapper > .settings-content');
  const pageTitle = document.getElementById('page-title-placeholder');
  const titles = { 'perfil-section': 'Mi Perfil', 'usuarios-section': 'Gestión de Usuarios' };

  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = link.dataset.target;
      if (!targetId) return;
      if (pageTitle && titles[targetId]) pageTitle.textContent = titles[targetId];
      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');
      contentSections.forEach(s => s.classList.toggle('is-active', s.id === targetId));
    });
  });

  // ===============================
  // LÓGICA 2: EDITAR PERFIL 
  // ===============================
  function startEdit(wrap) {
    const input = wrap.querySelector('input');
    if (!input || !input.hasAttribute('readonly')) return;
    wrap.classList.add('is-editing');
    wrap.dataset.originalValue = input.value;
    input.removeAttribute('readonly');
    input.focus();
    const v = input.value; input.value=''; input.value=v; 
  }
  function stopEdit(wrap, restore=false) {
    const input = wrap.querySelector('input');
    if (!input) return;
    if (restore && wrap.dataset.originalValue !== undefined) input.value = wrap.dataset.originalValue;
    input.setAttribute('readonly','');
    wrap.classList.remove('is-editing');
    delete wrap.dataset.originalValue;
  }

  // click en lápiz
  document.addEventListener('click', (e) => {
    const pencil = e.target.closest('.icon-edit');
    if (!pencil) return;
    const wrap = pencil.closest('.editable-field');
    if (!wrap) return;
    const input = wrap.querySelector('input');
    if (input?.hasAttribute('readonly')) startEdit(wrap);
    else stopEdit(wrap,false);
  });

  // doble clic sobre el valor
  document.addEventListener('dblclick', (e) => {
    const wrap = e.target.closest('.editable-field');
    if (!wrap) return;
    const input = wrap.querySelector('input');
    if (input?.hasAttribute('readonly')) startEdit(wrap);
  });

  // teclado en inputs editables
  document.addEventListener('keydown', (e) => {
    const input = e.target.closest('.editable-field input');
    if (!input) return;
    const wrap = input.closest('.editable-field');
    if (e.key === 'Escape') { e.preventDefault(); stopEdit(wrap,true); input.blur(); }
    if (e.key === 'Enter')  { e.preventDefault(); stopEdit(wrap,false); input.blur(); }
  });

  // blur cierra edición
  document.addEventListener('focusout', (e) => {
    const input = e.target.closest('.editable-field input');
    if (!input) return;
    const wrap = input.closest('.editable-field');
    if (!input.hasAttribute('readonly')) stopEdit(wrap,false);
  });

  // ===============================
  // LÓGICA 3: MANTENER PRESIONADO PARA MOSTRAR 
  // ===============================
  const revealTimers = new Map();

  function revealPasswordById(id) {
    const el = document.getElementById(id);
    if (el && (el.type === 'password' || el.type === 'text')) {
      el.type = 'text';
    }
  }
  function hidePasswordById(id) {
    const el = document.getElementById(id);
    if (el && (el.type === 'password' || el.type === 'text')) {
      el.type = 'password';
    }
  }
  function scheduleHide(id, ms = 3000) {
    clearTimeout(revealTimers.get(id));
    const t = setTimeout(() => hidePasswordById(id), ms);
    revealTimers.set(id, t);
  }


  document.addEventListener('mousedown', (e) => {
    const btn = e.target.closest('.btn-show-pass');
    if (!btn) return;
    const targetId = btn.dataset.target || btn.getAttribute('aria-controls');
    if (!targetId) return;
    revealPasswordById(targetId);
  });
  document.addEventListener('mouseup', (e) => {
    const btn = e.target.closest('.btn-show-pass');
    if (!btn) return;
    const targetId = btn.dataset.target || btn.getAttribute('aria-controls');
    if (!targetId) return;
    hidePasswordById(targetId);
  });
  document.addEventListener('mouseleave', (e) => {
    const btn = e.target.closest && e.target.closest('.btn-show-pass');
    if (!btn) return;
    const targetId = btn.dataset.target || btn.getAttribute('aria-controls');
    if (!targetId) return;
    hidePasswordById(targetId);
  });

 
  document.addEventListener('touchstart', (e) => {
    const btn = e.target.closest('.btn-show-pass');
    if (!btn) return;
    const targetId = btn.dataset.target || btn.getAttribute('aria-controls');
    if (!targetId) return;
    revealPasswordById(targetId);
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    const btn = e.target.closest('.btn-show-pass');
    if (!btn) return;
    const targetId = btn.dataset.target || btn.getAttribute('aria-controls');
    if (!targetId) return;
    hidePasswordById(targetId);
  });

 
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-show-pass');
    if (!btn) return;
    const targetId = btn.dataset.target || btn.getAttribute('aria-controls');
    if (!targetId) return;
    revealPasswordById(targetId);
    scheduleHide(targetId, 3000);
  });

  // Accesibilidad: teclado (Enter/Espacio) sobre el botón
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const btn = e.target.closest('.btn-show-pass');
    if (!btn) return;
    e.preventDefault();
    const targetId = btn.dataset.target || btn.getAttribute('aria-controls');
    if (!targetId) return;
    revealPasswordById(targetId);
    scheduleHide(targetId, 3000);
  });

  // ===============================
  // LÓGICA 4: SUBMIT PERFIL
  // ===============================
  const profileForm = document.getElementById('profile-form');
  profileForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = profileForm.getAttribute('action') || '/api/perfil/actualizar/';
    const payload = Object.fromEntries(new FormData(profileForm).entries());
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type':'application/json', 'X-CSRFToken': csrfToken },
      body: JSON.stringify(payload)
    })
    .then(r=>r.json())
    .then(data=>{
      if (!data.success) throw new Error(data.error || 'No se pudo actualizar el perfil.');
      toastOk(data.message || 'Perfil actualizado.');
      document.querySelectorAll('#profile-form .editable-field').forEach(w => {
        const i = w.querySelector('input'); if (i && !i.hasAttribute('readonly')) i.setAttribute('readonly','');
        w.classList.remove('is-editing');
      });
      if (data.user) {
        if (data.user.username) document.getElementById('username').value = data.user.username;
        if (data.user.email)    document.getElementById('email').value    = data.user.email;
      }
    })
    .catch(err=>toastErr(err.message));
  });

  // ===============================
  // LÓGICA 5: SUBMIT PASSWORD
  // ===============================
  const passwordForm = document.getElementById('password-form');
  passwordForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const current = document.getElementById('current-password')?.value || '';
    const p1 = document.getElementById('new-password')?.value || '';
    const p2 = document.getElementById('confirm-password')?.value || '';
    if (!current || !p1 || !p2) return toastErr('Completa todos los campos de contraseña.');
    if (p1 !== p2)              return toastErr('La confirmación no coincide.');
    if (p1.length < 8)          return toastErr('La nueva contraseña debe tener al menos 8 caracteres.');
    const url = passwordForm.getAttribute('action') || '/api/perfil/cambiar-password/';
    fetch(url, {
      method:'POST',
      headers:{'Content-Type':'application/json','X-CSRFToken':csrfToken},
      body:JSON.stringify({ current_password:current, new_password1:p1, new_password2:p2 })
    })
    .then(r=>r.json())
    .then(data=>{
      if (!data.success) throw new Error(data.error || 'No se pudo actualizar la contraseña.');
      toastOk(data.message || 'Contraseña actualizada.');
      passwordForm.reset();
    })
    .catch(err=>toastErr(err.message));
  });

  // ===============================
  // LÓGICA 6: CRUD USUARIOS
  // ===============================
  const userModalOverlay = document.getElementById('user-modal-overlay');
  const userModalTitle   = document.getElementById('user-modal-title');
  const userForm         = document.getElementById('user-form');
  const userIdInput      = document.getElementById('user-id');
  const userTableBody    = document.querySelector('.user-table tbody');

  const openModal  = () => userModalOverlay?.classList.remove('hidden');
  const closeModal = () => userModalOverlay?.classList.add('hidden');

  document.getElementById('btn-add-user')?.addEventListener('click', () => {
    userForm.reset();
    userIdInput.value = '';
    userModalTitle.textContent = 'Añadir Nuevo Usuario';
    const pwd = document.getElementById('password-modal'); if (pwd) pwd.required = true;
    openModal();
  });
  document.getElementById('user-modal-close')?.addEventListener('click', closeModal);
  document.getElementById('user-modal-cancel')?.addEventListener('click', closeModal);
  userModalOverlay?.addEventListener('click', (e) => { if (e.target === userModalOverlay) closeModal(); });

  userTableBody?.addEventListener('click', (event) => {
    const t = event.target;
    const editBtn = t.closest('.btn-edit-user');
    const delBtn  = t.closest('.btn-delete-user');

    if (editBtn) {
      const id = editBtn.dataset.userId;
      fetch(`/api/usuarios/${id}/detalles/`, { headers:{'X-Requested-With':'XMLHttpRequest'} })
      .then(r=>r.json())
      .then(d=>{
        if (!d.id) throw new Error('No se pudo cargar el usuario.');
        userForm.reset();
        userIdInput.value = d.id;
        document.getElementById('username-modal').value = d.username || '';
        document.getElementById('email-modal').value    = d.email || '';
        if (d.rol !== undefined) document.getElementById('rol-modal').value = String(d.rol);
        const pwd = document.getElementById('password-modal'); if (pwd){ pwd.value=''; pwd.required=false; }
        userModalTitle.textContent = 'Editar Usuario';
        openModal();
      })
      .catch(err=>toastErr(err.message));
    }

    if (delBtn) {
      const id = delBtn.dataset.userId;
      const ask = () => window.Swal
        ? Swal.fire({title:'¿Estás seguro?',text:'¡No podrás revertir esto!',icon:'warning',showCancelButton:true,confirmButtonColor:'#d33',cancelButtonText:'Cancelar',confirmButtonText:'Sí, ¡eliminar!'})
        : Promise.resolve({isConfirmed: confirm('¿Eliminar este usuario?')});

      ask().then(res=>{
        if (!res.isConfirmed) return;
        fetch(`/api/usuarios/${id}/eliminar/`, { method:'POST', headers:{'X-CSRFToken':csrfToken,'X-Requested-With':'XMLHttpRequest'} })
        .then(r=>r.json())
        .then(d=>{
          if (!d.success) throw new Error(d.error || 'No se pudo eliminar.');
          if (window.Swal) Swal.fire('¡Eliminado!', d.message || 'Usuario eliminado.', 'success');
          document.querySelector(`tr[data-user-row-id="${id}"]`)?.remove();
        })
        .catch(err=>toastErr(err.message));
      });
    }
  });

  userForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = userIdInput.value.trim();
    const url = id ? `/api/usuarios/${id}/editar/` : '/api/usuarios/crear/';
    const data = Object.fromEntries(new FormData(userForm).entries());
    fetch(url, {
      method:'POST', headers:{'Content-Type':'application/json','X-CSRFToken':csrfToken}, body:JSON.stringify(data)
    })
    .then(r=>r.json())
    .then(res=>{
      if (!res.success) throw new Error(res.error || 'No se pudo guardar.');
      closeModal();
      if (window.Swal) Swal.fire({icon:'success',title:'¡Éxito!',text:res.message||'Guardado con éxito.',timer:1800,showConfirmButton:false})
        .then(()=>location.reload());
      else { alert('Guardado con éxito.'); location.reload(); }
    })
    .catch(err=>toastErr(err.message));
  });

});
