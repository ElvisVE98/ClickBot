// static/js/theme.js

(() => {
    'use strict';

    const getStoredTheme = () => localStorage.getItem('theme');
    const setStoredTheme = theme => localStorage.setItem('theme', theme);

    // Función para obtener el tema preferido 
    const getPreferredTheme = () => {
        const storedTheme = getStoredTheme();
        if (storedTheme) {
            return storedTheme;
        }
        
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    };

    // Función para aplicar el tema al HTML
    const setTheme = theme => {
        if (theme === 'auto') {
            
            document.documentElement.setAttribute('data-theme', (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
        } else {
            
            document.documentElement.setAttribute('data-theme', theme);
        }
    };

   
    const updateUI = theme => {
        const themeIcon = document.getElementById('theme-icon');
        
        // Cambia el ícono principal
        if (theme === 'auto') {
            themeIcon.className = 'fas fa-circle-half-stroke';
        } else if (theme === 'dark') {
            themeIcon.className = 'fas fa-moon';
        } else {
            themeIcon.className = 'fas fa-sun';
        }

        // Marca como activo el botón del dropdown 
        document.querySelectorAll('[data-theme-value]').forEach(button => {
            if (button.getAttribute('data-theme-value') === theme) {
                button.classList.add('active');
            } else {
                button.classList.remove('active');
            }
        });
    };

    // Aplica el tema en la carga inicial
    setTheme(getPreferredTheme());
    updateUI(getPreferredTheme());

    
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (getStoredTheme() === 'auto') {
            setTheme('auto');
            updateUI('auto');
        }
    });

    
    window.addEventListener('DOMContentLoaded', () => {
        const dropdownToggle = document.getElementById('theme-toggle-btn');
        const dropdownMenu = document.getElementById('theme-dropdown-menu');
        
        // Lógica para abrir/cerrar el dropdown
        dropdownToggle.addEventListener('click', () => {
            dropdownMenu.classList.toggle('show');
        });

        
        window.addEventListener('click', (e) => {
            if (!dropdownToggle.contains(e.target) && !dropdownMenu.contains(e.target)) {
                dropdownMenu.classList.remove('show');
            }
        });
        
        // Lógica para los botones del dropdown
        document.querySelectorAll('[data-theme-value]').forEach(toggle => {
            toggle.addEventListener('click', () => {
                const theme = toggle.getAttribute('data-theme-value');
                setStoredTheme(theme);
                setTheme(theme);
                updateUI(theme);
                dropdownMenu.classList.remove('show'); 
            });
        });
    });
})();