

document.addEventListener('DOMContentLoaded', function() {


    tsParticles.load("tsparticles", {
      preset: "links",
      background: {
        color: {
          value: "transparent"
        }
      },
      particles: {
        color: {
          value: "#ffffff"
        },
        links: {
          color: "#ffa900", 
          distance: 150,
          enable: true,
          opacity: 0.4,
          width: 1
        },
        move: {
          direction: "none",
          enable: true,
          outModes: {
            default: "bounce"
          },
          random: false,
          speed: 1.5,
          straight: false
        },
        number: {
          density: {
            enable: true,
            area: 800
          },
          value: 80
        },
        opacity: {
          value: 0.5
        },
        shape: {
          type: "circle"
        },
        size: {
          value: { min: 1, max: 3 }
        }
      },
      interactivity: {
        events: {
          onHover: {
            enable: true,
            mode: "grab"
          },
          onClick: {
            enable: true,
            mode: "push"
          }
        },
        modes: {
          grab: {
            distance: 200,
            links: {
              opacity: 1
            }
          },
          push: {
            quantity: 4
          }
        }
      },
      detectRetina: true
    });

    
    // funcion para mostrar la contraseña 
    const togglePassword = document.getElementById('togglePassword');
    const passwordInput = document.getElementById('contrasena');

    if (togglePassword && passwordInput) {
        togglePassword.addEventListener('click', function() {
            
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            
            // Cambia el ícono (ojo abierto / ojo tachado)
            if (type === 'password') {
                // SVG de Ojo Abierto
                this.innerHTML = `
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>`;
            } else {
                // SVG de Ojo Tachado
                this.innerHTML = `
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07l-5.72 5.72"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>`;
            }
        });
    }
    




    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', function(event) {
            event.preventDefault();
            const userInput = document.getElementById('correo');
            const passwordInput = document.getElementById('contrasena');
            const username = userInput.value.trim();
            const password = passwordInput.value.trim();

            if (username === '' || password === '') {
                Swal.fire({
                    icon: 'error',
                    title: 'Campos incompletos',
                    text: 'Por favor, ingresa tu usuario y contraseña.',
                    confirmButtonColor: '#3085d6'
                });
                return;
            }

            if (password.length < 6) {
                Swal.fire({
                    icon: 'warning',
                    title: 'Contraseña o usuario incorrecto',
                    text: 'Verifique e intente nuevamente',
                    confirmButtonColor: '#3085d6'
                });
                return;
            }

            Swal.fire({
                title: 'Iniciando sesión...',
                text: 'Por favor, espera.',
                allowOutsideClick: false,
                didOpen: () => {
                    Swal.showLoading();
                }
            });
            
            loginForm.submit();
        });
    }

    const djangoErrorDiv = document.querySelector('.login-error');
    if (djangoErrorDiv && djangoErrorDiv.textContent.trim() !== '') {
        Swal.fire({
            icon: 'error',
            title: 'Error de inicio de sesión',
            text: djangoErrorDiv.textContent,
            confirmButtonColor: '#d33'
        });
    }
});