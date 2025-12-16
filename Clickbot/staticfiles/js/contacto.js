
document.addEventListener('DOMContentLoaded', function() {
    const sendBtn = document.getElementById('sendContactBtn');
    if (sendBtn) {
        sendBtn.addEventListener('click', submitContact);
    }
});

async function submitContact(e) {
    e.preventDefault(); 
    
    const btn = document.getElementById('sendContactBtn');
    const nameInput = document.getElementById('contactName');
    const emailInput = document.getElementById('contactEmail');
    const msgInput = document.getElementById('contactMessage');
    
    if (!nameInput.value.trim() || !emailInput.value.trim() || !msgInput.value.trim()) {
        Swal.fire({
            icon: 'warning',
            title: 'Faltan datos',
            text: 'Por favor, completa todos los campos para continuar.',
            confirmButtonColor: '#003366'
        });
        return; 
    }

    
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

    
    if (msgInput.value.length < 10) {
        Swal.fire({
            icon: 'info',
            title: 'Mensaje muy corto',
            text: 'Por favor detalla un poco más tu consulta (mínimo 10 caracteres).',
            confirmButtonColor: '#003366'
        });
        return;
    }

   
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

            Swal.fire({
                icon: 'success',
                title: '¡Mensaje Enviado!',
                text: 'Gracias por escribirnos. Te responderemos a la brevedad.',
                confirmButtonColor: '#ff9900'
            });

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
    
        btn.disabled = false;
        btn.innerText = originalText;
    }
}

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