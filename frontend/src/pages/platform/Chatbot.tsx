import React, { useState, useRef, useEffect } from 'react';
import api from '../../services/api';
import { Bot, Send, User } from 'lucide-react';

interface Message {
  text: string;
  sender: 'user' | 'bot';
}

/**
 * Chatbot - Panel de interacción con Gemini AI en lenguaje natural.
 * Envía las preguntas sobre base de datos al backend y renderiza las respuestas.
 */
const Chatbot: React.FC = () => {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { text: '¡Hola! Soy tu asistente de ClickBot. Pregúntame sobre ventas, stock o recomendaciones de tu inventario.', sender: 'bot' }
  ]);
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll al final del chat tras cada mensaje
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = question.trim();
    if (!query || loading) return;

    setQuestion('');
    setMessages(prev => [...prev, { text: query, sender: 'user' }]);
    setLoading(true);

    try {
      // Petición a la vista de chatbot_query del backend Django
      const response = await api.post('/chatbot_query/', { question: query });
      
      const answer = response.data.answer || 'No obtuve una respuesta estructurada.';
      
      setMessages(prev => [...prev, { text: answer, sender: 'bot' }]);
    } catch (err) {
      console.error('Error al consultar chatbot:', err);
      setMessages(prev => [...prev, { text: 'Lo siento, hubo un error de conexión al procesar tu solicitud.', sender: 'bot' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 flex flex-col h-[calc(100vh-12rem)]">
      <div>
        <h1 className="text-3xl font-black text-white">Chatbot Inteligente</h1>
        <p className="text-sm text-slate-400">Consulta datos mediante lenguaje natural conectado a Gemini AI</p>
      </div>

      {/* Contenedor de Chat */}
      <div className="flex-grow bg-slate-900 border border-slate-800 rounded-2xl p-6 overflow-y-auto space-y-4 flex flex-col">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex items-start gap-3.5 max-w-[80%] ${
              msg.sender === 'user' ? 'self-end flex-row-reverse' : 'self-start'
            }`}
          >
            {/* Avatar */}
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                msg.sender === 'user' ? 'bg-emerald-500 text-slate-950 font-bold text-xs' : 'bg-slate-850 text-emerald-400'
              }`}
            >
              {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-5 h-5" />}
            </div>

            {/* Burbuja de Texto */}
            <div
              className={`p-4 rounded-2xl border text-sm leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-slate-100 rounded-tr-none'
                  : 'bg-slate-950 border-slate-800/80 text-slate-300 rounded-tl-none'
              }`}
            >
              <p className="whitespace-pre-line">{msg.text}</p>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-start gap-3.5 self-start max-w-[80%]">
            <div className="w-8 h-8 rounded-lg bg-slate-850 text-emerald-400 flex items-center justify-center">
              <Bot className="w-5 h-5 animate-pulse" />
            </div>
            <div className="p-4 rounded-2xl border bg-slate-950 border-slate-800/80 text-slate-500 text-sm rounded-tl-none animate-pulse">
              Pensando respuesta...
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Formulario de Entrada */}
      <form onSubmit={handleSend} className="flex gap-3">
        <input
          type="text"
          value={question}
          onChange={e => setQuestion(e.target.value)}
          disabled={loading}
          className="flex-grow px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl text-white text-sm focus:outline-none focus:border-emerald-500/50"
          placeholder="Escribe tu consulta (Ej: ¿Cuál es el producto más vendido este mes?)..."
        />
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 bg-emerald-400 hover:bg-emerald-300 disabled:bg-emerald-500/50 text-slate-950 font-bold rounded-xl transition-colors text-sm flex items-center gap-2 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          Enviar
        </button>
      </form>
    </div>
  );
};

export default Chatbot;
