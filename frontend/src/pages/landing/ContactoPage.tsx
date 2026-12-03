import React, { useState } from 'react';
import api from '../../services/api';
import { Send, CheckCircle2, AlertCircle } from 'lucide-react';

/**
 * ContactoPage - Formulario de contacto público para ClickBot.
 * Se comunica con el backend enviando la información del mensaje a la API.
 * Soporta modo claro/oscuro de forma nativa.
 */
const ContactoPage: React.FC = () => {
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);

    try {
      const response = await api.post('/api/enviar-contacto/', {
        nombre,
        correo,
        mensaje,
      });

      if (response.data.success) {
        setStatus({
          type: 'success',
          text: '¡Mensaje enviado con éxito! Nos pondremos en contacto contigo pronto.',
        });
        setNombre('');
        setCorreo('');
        setMensaje('');
      } else {
        setStatus({
          type: 'error',
          text: response.data.message || 'Ocurrió un error al procesar el envío.',
        });
      }
    } catch (err: any) {
      console.error('Error al enviar mensaje de contacto:', err);
      setStatus({
        type: 'error',
        text: 'Error de conexión. Por favor verifica los datos e inténtalo de nuevo.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-16 px-4 text-slate-900 dark:text-slate-100">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white mb-2">Ponte en Contacto</h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          ¿Tienes dudas o necesitas soporte técnico sobre ClickBot? Escríbenos.
        </p>
      </div>

      {status && (
        <div
          className={`p-4 mb-6 rounded-xl border flex gap-3 items-start text-sm ${
            status.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-450'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-550'
          }`}
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Nombre Completo
          </label>
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none"
            placeholder="Ej: Elvis Velásquez"
            required
            disabled={loading}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Correo Electrónico
          </label>
          <input
            type="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none"
            placeholder="ejemplo@correo.com"
            required
            disabled={loading}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Mensaje o Consulta
          </label>
          <textarea
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            rows={5}
            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-250 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none resize-none"
            placeholder="Describe tu mensaje detalladamente..."
            required
            disabled={loading}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-emerald-450 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
        >
          {loading ? (
            <span>Enviando...</span>
          ) : (
            <>
              <Send className="w-4 h-4" />
              Enviar Consulta
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default ContactoPage;
