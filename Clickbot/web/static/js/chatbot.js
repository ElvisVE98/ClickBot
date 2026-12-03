// Clickbot/web/static/js/chatbot.js

(() => {
    // --- Referencias a los elementos del DOM ---
    const chatbotToggleBtn = document.getElementById('chatbot-toggle-btn');
    const chatbotWindow = document.getElementById('chatbot-window');
    const closeBtn = document.getElementById('chatbot-close-btn');
    const messageContainer = document.getElementById('chatbot-messages');
    const chatbotForm = document.getElementById('chatbot-form');
    const inputField = document.getElementById('chatbot-input');


/////// para el texarea del chatbot y se pueda expandir segun la cantidad de palabras que se escriban 
inputField.addEventListener('input', function() {
        this.style.height = 'auto'; 
        this.style.height = (this.scrollHeight) + 'px'; 
    });

    
  


function toggleChatbot() {
    const isHidden = chatbotWindow.classList.contains('hidden');
    if (isHidden) {
        
        chatbotToggleBtn.classList.add('hidden');
        chatbotWindow.classList.remove('hidden');
    } else {
        
        chatbotWindow.classList.add('hidden');
      
        setTimeout(() => {
            chatbotToggleBtn.classList.remove('hidden');
        }, 300); 
    }
}

    function addMessage(text, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        messageDiv.innerHTML = `<p>${text}</p>`; 
        messageContainer.appendChild(messageDiv);
   
        messageContainer.scrollTop = messageContainer.scrollHeight;
    }
    
    // --- Lógica principal ---
    async function handleFormSubmit(event) {
        event.preventDefault();
        const userQuestion = inputField.value.trim();

        if (!userQuestion) return;



        
        addMessage(userQuestion, 'user');
        inputField.value = ''; 



        
        const thinkingDiv = document.createElement('div');
        thinkingDiv.className = 'message bot-message';
        thinkingDiv.innerHTML = `<p>Pensando...</p>`;
        messageContainer.appendChild(thinkingDiv);
        messageContainer.scrollTop = messageContainer.scrollHeight;



        try {
            
            const response = await fetch('/chatbot_query/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': document.querySelector('[name=csrfmiddlewaretoken]').value
                },
                body: JSON.stringify({ question: userQuestion })
            });

            const data = await response.json();

          
            if (data.answer) {
                const formattedAnswer = data.answer.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
                thinkingDiv.innerHTML = `<p>${formattedAnswer}</p>`;
            } else {
                thinkingDiv.innerHTML = `<p>Lo siento, hubo un error: ${data.error || 'No se pudo obtener respuesta.'}</p>`;
            }
            
        } catch (error) {
            console.error('Error en la comunicación con el chatbot:', error);
            thinkingDiv.innerHTML = `<p>Error de conexión. Inténtalo de nuevo.</p>`;
        }
        messageContainer.scrollTop = messageContainer.scrollHeight;
    }

    chatbotToggleBtn.addEventListener('click', toggleChatbot);
    closeBtn.addEventListener('click', toggleChatbot);
    chatbotForm.addEventListener('submit', handleFormSubmit);

})();