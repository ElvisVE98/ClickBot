import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Plus, PencilLine, Trash2, AlertCircle } from 'lucide-react';

interface SupplierAPI {
  id: number;
  nombre: string;
  contacto: string;
  telefono: string;
  email: string;
  condiciones_pago: string;
}

/**
 * Proveedores - Panel de administración de Proveedores.
 * Administra proveedores y conecta con la base de datos Supabase usando Django CRUD APIs.
 */
const Proveedores: React.FC = () => {
  const [suppliers, setSuppliers] = useState<SupplierAPI[]>([]);
  const [loading, setLoading] = useState(true);

  // Estados de Formulario
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nombre, setNombre] = useState('');
  const [contacto, setContacto] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [condicionesPago, setCondicionesPago] = useState('');
  
  const [formOpen, setFormOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchSuppliers = async () => {
    try {
      const response = await api.get('/clientes/');
      setSuppliers(response.data.proveedores || []);
    } catch (err) {
      console.error('Error al cargar proveedores:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const handleOpenCreate = () => {
    setEditingId(null);
    setNombre('');
    setContacto('');
    setTelefono('');
    setEmail('');
    setConditionsPago('30 días');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const setConditionsPago = (val: string) => {
    setCondicionesPago(val);
  };

  const handleOpenEdit = (sup: SupplierAPI) => {
    setEditingId(sup.id);
    setNombre(sup.nombre);
    setContacto(sup.contacto);
    setTelefono(sup.telefono);
    setEmail(sup.email);
    setCondicionesPago(sup.condiciones_pago);
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const payload = {
      nombreproveedor: nombre,
      contacto,
      telefono,
      email,
      condicionespago: condicionesPago
    };

    try {
      if (editingId === null) {
        const response = await api.post('/proveedores/crear/', payload);
        if (response.data.success) {
          setFormOpen(false);
          fetchSuppliers();
        } else {
          setErrorMsg(response.data.error || 'Error al guardar');
        }
      } else {
        const response = await api.post(`/proveedores/editar/${editingId}/`, payload);
        if (response.data.success || response.data.Message) {
          setFormOpen(false);
          fetchSuppliers();
        } else {
          setErrorMsg(response.data.error || 'Error al actualizar');
        }
      }
    } catch (err: any) {
      console.error('Error al guardar proveedor:', err);
      setErrorMsg(err.response?.data?.error || 'Error en la petición.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('¿Seguro que deseas eliminar este proveedor?')) return;
    try {
      const response = await api.post(`/proveedores/eliminar/${id}/`);
      if (response.data.success) {
        setSuppliers(suppliers.filter(s => s.id !== id));
      }
    } catch (err) {
      console.error('Error al eliminar proveedor:', err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">Directorio de Proveedores</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Administra tus contactos de abastecimiento</p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="px-4 py-2 bg-gradient-to-r from-violet-500 to-amber-500 hover:from-violet-400 hover:to-amber-400 text-slate-955 font-bold rounded-xl transition-all flex items-center gap-2 text-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Añadir Proveedor
        </button>
      </div>

      {formOpen && (
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl space-y-4 shadow-sm">
          <h3 className="text-slate-900 dark:text-white font-bold text-base">
            {editingId === null ? 'Registrar Proveedor' : 'Editar Proveedor'}
          </h3>

          {errorMsg && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-lg text-xs flex gap-2 items-center">
              <AlertCircle className="w-4 h-4" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Nombre Comercial</label>
              <input
                type="text"
                value={nombre}
                onChange={e => setNombre(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Contacto / Nombre</label>
              <input
                type="text"
                value={contacto}
                onChange={e => setContacto(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Teléfono</label>
              <input
                type="text"
                value={telefono}
                onChange={e => setTelefono(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Correo Electrónico</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Condiciones de Pago</label>
              <input
                type="text"
                value={condicionesPago}
                onChange={e => setCondicionesPago(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                placeholder="Ej: Contado, 30 días, 60 días"
              />
            </div>
            <div className="md:col-span-2 flex gap-3 pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-450 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg transition-colors cursor-pointer"
              >
                Guardar Proveedor
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="text-slate-500 dark:text-slate-400 text-sm">Cargando directorio...</div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
              <tr>
                <th className="p-4">Proveedor</th>
                <th className="p-4">Persona de Contacto</th>
                <th className="p-4">Teléfono</th>
                <th className="p-4">Email</th>
                <th className="p-4">Plazo Pago</th>
                <th className="p-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {suppliers.map(s => (
                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                  <td className="p-4 font-semibold text-slate-900 dark:text-white">{s.nombre}</td>
                  <td className="p-4 text-slate-500 dark:text-slate-400">{s.contacto || 'N/A'}</td>
                  <td className="p-4 font-mono text-xs">{s.telefono || 'N/A'}</td>
                  <td className="p-4 text-xs text-slate-550 dark:text-slate-400">{s.email || 'N/A'}</td>
                  <td className="p-4 text-xs text-slate-550 dark:text-slate-400">{s.condiciones_pago || 'N/A'}</td>
                  <td className="p-4 text-center flex justify-center gap-2">
                    <button
                      onClick={() => handleOpenEdit(s)}
                      className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
                    >
                      <PencilLine className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(s.id)}
                      className="p-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-600 dark:text-rose-400 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Proveedores;
