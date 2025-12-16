window.addEventListener('DOMContentLoaded', event => {
    const navbar = document.body.querySelector('#mainNav');

    if (navbar) {
        new bootstrap.ScrollSpy(document.body, {
            target: '#mainNav',
            offset: 74,
        });

        const navbarShrink = function () {
            if (window.scrollY === 0) {
                navbar.classList.remove('navbar-shrink');
            } else {
                navbar.classList.add('navbar-shrink');
            }
        };

        navbarShrink();

        document.addEventListener('scroll', navbarShrink);
    }
});


document.addEventListener('DOMContentLoaded', function() {
    const sendBtn = document.getElementById('sendContactBtn');
    if (sendBtn) {
        sendBtn.addEventListener('click', submitContact);
    }
});

async function submitContact(e) {
    e.preventDefault(); // Evita que el botón recargue la página
    
    const btn = document.getElementById('sendContactBtn');
    const nameInput = document.getElementById('contactName');
    const emailInput = document.getElementById('contactEmail');
    const msgInput = document.getElementById('contactMessage');
    
    // --- 1. VALIDACIÓN DE CAMPOS VACÍOS ---
    if (!nameInput.value.trim() || !emailInput.value.trim() || !msgInput.value.trim()) {
        Swal.fire({
            icon: 'warning',
            title: 'Faltan datos',
            text: 'Por favor, completa todos los campos para continuar.',
            confirmButtonColor: '#003366'
        });
        return; // Detiene la función aquí
    }

    // --- 2. VALIDACIÓN DE FORMATO DE CORREO ---
    // Expresión regular simple para emails
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailInput.value)) {
        Swal.fire({
            icon: 'error',
            title: 'Correo inválido',
            text: 'Por favor ingresa un correo electrónico válido (ej: usuario@gmail.com).',
            confirmButtonColor: '#003366'
        });
        return;
    }

    // --- 3. VALIDACIÓN DE LONGITUD DE MENSAJE ---
    if (msgInput.value.length < 10) {
        Swal.fire({
            icon: 'info',
            title: 'Mensaje muy corto',
            text: 'Por favor detalla un poco más tu consulta (mínimo 10 caracteres).',
            confirmButtonColor: '#003366'
        });
        return;
    }

    // --- SI PASA LAS VALIDACIONES, ENVIAMOS ---
    
    // Guardar texto original del botón
    const originalText = btn.innerText;
    btn.disabled = true;
    btn.innerText = "Enviando...";
    
    const data = {
        nombre: nameInput.value,
        correo: emailInput.value,
        mensaje: msgInput.value
    };

    try {
        const csrftoken = getCookie('csrftoken');

        const response = await fetch('/api/enviar-contacto/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': csrftoken
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            // Cerrar el modal PRIMERO
            const modalEl = document.getElementById('contactModal');
            const modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) {
                modal.hide();
            }

            // Mostrar alerta de éxito DESPUÉS
            Swal.fire({
                icon: 'success',
                title: '¡Mensaje Enviado!',
                text: 'Gracias por escribirnos. Te responderemos a la brevedad.',
                confirmButtonColor: '#ff9900'
            });

            // Limpiar formulario
            document.getElementById('contactForm').reset();

        } else {
            throw new Error(result.message || 'Error del servidor');
        }

    } catch (error) {
        console.error('Error:', error);
        Swal.fire({
            icon: 'error',
            title: 'Error de envío',
            text: 'Hubo un problema al enviar tu mensaje. Revisa tu conexión.',
            confirmButtonColor: '#d33'
        });
    } finally {
        // Restaurar botón siempre (tenga éxito o falle)
        btn.disabled = false;
        btn.innerText = originalText;
    }
}

// Función auxiliar para cookies
function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}