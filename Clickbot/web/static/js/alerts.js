(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('lowStockModal');
    const btnOk = document.getElementById('btnCloseLowStock');

    if (!modal) return; // no hay stock bajo global, nada que hacer

    const STORAGE_KEY = 'lowStockLastShownSession';
    const INTERVAL_MS = 60 * 60 * 1000; // 1 hora en milisegundos

    const now = Date.now();
    const lastShownRaw = sessionStorage.getItem(STORAGE_KEY);
    const lastShown = lastShownRaw ? parseInt(lastShownRaw, 10) : 0;

    // 1) Si nunca se ha mostrado en esta sesión -> mostrar inmediatamente
    // 2) Si ya se mostró, solo volver a mostrar si pasó 1 hora
    if (!lastShown || (now - lastShown) >= INTERVAL_MS) {
      modal.classList.add('modal-visible');
    }

    const cerrar = () => {
      modal.classList.remove('modal-visible');
      // registramos el momento en que se cerró para contar la próxima hora
      sessionStorage.setItem(STORAGE_KEY, String(Date.now()));
    };

    if (btnOk) {
      btnOk.addEventListener('click', cerrar);
    }

    modal.addEventListener('click', (e) => {
      if (e.target === modal) cerrar();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('modal-visible')) {
        cerrar();
      }
    });
  });
})();
