document.addEventListener('DOMContentLoaded', function() {
  
  // --- LÓGICA PARA EL SIDEBAR RESPONSIVO (Tu nueva versión) ---
  const hamburgerBtn = document.querySelector('.hamburger');
  const backdrop = document.querySelector('.resp-backdrop');
  const sidebar = document.querySelector('.sidebar');
  
  function openSidebar() {
    document.body.classList.add('sidebar-open');
  }

  function closeSidebar() {
    document.body.classList.remove('sidebar-open');
  }

  if (hamburgerBtn) {
    hamburgerBtn.addEventListener('click', openSidebar);
  }

  if (backdrop) {
    backdrop.addEventListener('click', closeSidebar);
  }

  if (sidebar) {
    const menuItems = sidebar.querySelectorAll('.menu a');
    menuItems.forEach(item => {
      item.addEventListener('click', function() {
        if (window.innerWidth < 992) {
          closeSidebar();
        }
      });
    });
  }
  
  // --- LÓGICA PARA EL MENÚ DESPLEGABLE DE USUARIO (La versión que faltaba) ---
  const avatarButton = document.getElementById('avatar-button');
  const dropdownMenu = document.getElementById('dropdown-menu');

  if (avatarButton && dropdownMenu) {
      avatarButton.addEventListener('click', function (event) {
          event.stopPropagation(); 
          dropdownMenu.classList.toggle('show');
      });

      // Cierra el menú si se hace clic en cualquier otro lugar de la página
      window.addEventListener('click', function (event) {
          if (dropdownMenu.classList.contains('show') && !dropdownMenu.contains(event.target) && !avatarButton.contains(event.target)) {
              dropdownMenu.classList.remove('show');
          }
      });
  }

});
// (Error de la llave '}' extra corregido. El archivo termina aquí.)