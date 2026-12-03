import React, { useState } from 'react';
import api from '../../services/api';
import { Send } from 'lucide-react';

const Contacto: React.FC = () => {
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [loading, setLoading] = useState(false);
  const [contactStatus, setContactStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setContactStatus(null);

    try {
      const response = await api.post('/api/enviar-contacto/', {
        nombre,
        correo,
        mensaje,
      });

      if (response.data.success) {
        setContactStatus({
          type: 'success',
          text: '¡Mensaje enviado con éxito! Nos pondremos en contacto contigo pronto.',
        });
        setNombre('');
        setCorreo('');
        setMensaje('');
      } else {
        setContactStatus({
          type: 'error',
          text: response.data.message || 'Error al enviar el mensaje de contacto.',
        });
      }
    } catch (err: any) {
      console.error('Error al enviar contacto:', err);
      setContactStatus({
        type: 'error',
        text: 'Error de conexión. Inténtalo de nuevo en unos momentos.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="py-20 bg-white dark:bg-slate-900/20 transition-colors" id="contacto">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12 space-y-3">
          <h2 className="text-3xl font-extrabold text-slate-900 dark:text-white">Hablemos de tu Negocio</h2>
          <p className="text-slate-500 dark:text-slate-400 max-w-xl mx-auto text-sm">
            Completa el formulario y recibe una asesoría personalizada sobre cómo implementar IA en tu gestión.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm">
          {contactStatus && (
            <div 
              className={`p-4 mb-6 rounded-xl text-xs font-semibold border ${
                contactStatus.type === 'success' 
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-500'
              }`}
            >
              {contactStatus.text}
            </div>
          )}

          <form onSubmit={handleContactSubmit} className="space-y-6 text-xs text-slate-700 dark:text-slate-300">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-2 font-bold uppercase tracking-wider text-[9px]">Nombre completo</label>
                <input
                  type="text"
                  value={nombre}
                  onChange={e => setNombre(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none"
                  placeholder="Ej: Elvis Velásquez"
                  required
                  disabled={loading}
                />
              </div>
              <div>
                <label className="block text-slate-500 dark:text-slate-400 mb-2 font-bold uppercase tracking-wider text-[9px]">Correo Electrónico</label>
                <input
                  type="email"
                  value={correo}
                  onChange={e => setCorreo(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none"
                  placeholder="Ej: elvis@clickbot.store"
                  required
                  disabled={loading}
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-2 font-bold uppercase tracking-wider text-[9px]">Mensaje de consulta</label>
              <textarea
                value={mensaje}
                onChange={e => setMensaje(e.target.value)}
                rows={4}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white resize-none focus:outline-none"
                placeholder="Describe cómo te gustaría integrar ClickBot en tu local..."
                required
                disabled={loading}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-violet-500 to-amber-500 hover:from-violet-400 hover:to-amber-400 text-slate-950 font-bold rounded-xl transition-all cursor-pointer shadow-lg shadow-violet-500/10 flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              {loading ? 'Enviando Asesoría...' : 'Enviar Consulta de Contacto'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};

export default Contacto;
