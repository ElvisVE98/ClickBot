import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Plus, PencilLine, Trash2, AlertCircle } from 'lucide-react';

interface UserAPI {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  rol: string;
  rol_id: number | null;
}

interface RoleAPI {
  id: number;
  name: string;
}

/**
 * Usuarios - Administración de Usuarios y Roles (Acceso Admin).
 * Permite listar, crear, editar y eliminar cuentas de colaboradores de ClickBot.
 */
const Usuarios: React.FC = () => {
  const [users, setUsers] = useState<UserAPI[]>([]);
  const [roles, setRoles] = useState<RoleAPI[]>([]);
  const [loading, setLoading] = useState(true);

  // Formulario
  const [editingId, setEditingId] = useState<number | null>(null);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [rolId, setRolId] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      const response = await api.get('/configuracion/');
      setUsers(response.data.users || []);
      setRoles(response.data.roles || []);
    } catch (err) {
      console.error('Error al cargar usuarios:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleOpenCreate = () => {
    setEditingId(null);
    setUsername('');
    setEmail('');
    setPassword('');
    setFirstName('');
    setLastName('');
    setRolId(roles[0]?.id.toString() || '');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (u: UserAPI) => {
    setEditingId(u.id);
    setUsername(u.username);
    setEmail(u.email);
    setPassword('');
    setFirstName(u.first_name);
    setLastName(u.last_name);
    setRolId(u.rol_id?.toString() || '');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const payload = {
      username,
      email,
      password: password || undefined,
      rol: rolId,
      first_name: firstName,
      last_name: lastName
    };

    try {
      if (editingId === null) {
        const response = await api.post('/api/usuarios/crear/', payload);
        if (response.data.success) {
          setFormOpen(false);
          fetchUsers();
        } else {
          setErrorMsg(response.data.error || 'Error al crear usuario.');
        }
      } else {
        const response = await api.post(`/api/usuarios/${editingId}/editar/`, payload);
        if (response.data.success) {
          setFormOpen(false);
          fetchUsers();
        } else {
          setErrorMsg(response.data.error || 'Error al actualizar usuario.');
        }
      }
    } catch (err: any) {
      console.error('Error al guardar usuario:', err);
      setErrorMsg(err.response?.data?.error || 'Error al procesar la solicitud.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('¿Seguro que deseas eliminar este usuario?')) return;
    try {
      const response = await api.post(`/api/usuarios/${id}/eliminar/`);
      if (response.data.success) {
        setUsers(users.filter(u => u.id !== id));
      } else {
        alert(response.data.error || 'No se pudo eliminar el usuario.');
      }
    } catch (err: any) {
      console.error('Error al eliminar usuario:', err);
      alert(err.response?.data?.error || 'Error al eliminar.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">Colaboradores y Permisos</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Gestiona cuentas de administradores y vendedores</p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="px-4 py-2 bg-gradient-to-r from-violet-500 to-amber-500 hover:from-violet-400 hover:to-amber-400 text-slate-950 font-bold rounded-xl transition-all flex items-center gap-2 text-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Añadir Usuario
        </button>
      </div>

      {formOpen && (
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl space-y-4 shadow-sm">
          <h3 className="text-slate-900 dark:text-white font-bold text-base">
            {editingId === null ? 'Registrar Colaborador' : 'Editar Colaborador'}
          </h3>

          {errorMsg && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-lg text-xs flex gap-2 items-center">
              <AlertCircle className="w-4 h-4" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Nombre de Usuario</label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full px-3 py-2 bg-slate-55 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Contraseña {editingId !== null && '(Dejar en blanco para no cambiar)'}</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full px-3 py-2 bg-slate-55 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required={editingId === null}
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Nombre</label>
              <input
                type="text"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-55 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Apellido</label>
              <input
                type="text"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                className="w-full px-3 py-2 bg-slate-55 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Correo Electrónico</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full px-3 py-2 bg-slate-55 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">Rol de Acceso</label>
              <select
                value={rolId}
                onChange={e => setRolId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-55 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white"
                required
              >
                {roles.map(r => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2 flex gap-3 pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-450 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg transition-colors cursor-pointer"
              >
                Guardar Usuario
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
        <div className="text-slate-505 dark:text-slate-400 text-sm">Cargando colaboradores...</div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-slate-600 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
              <tr>
                <th className="p-4">Usuario</th>
                <th className="p-4">Nombre Completo</th>
                <th className="p-4">Email</th>
                <th className="p-4 font-center">Rol</th>
                <th className="p-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {users.map(u => (
                <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                  <td className="p-4 font-bold text-slate-900 dark:text-white">{u.username}</td>
                  <td className="p-4 text-xs">{u.first_name} {u.last_name || 'N/A'}</td>
                  <td className="p-4 text-xs text-slate-500">{u.email}</td>
                  <td className="p-4 text-xs font-semibold">
                    <span className={`px-2 py-0.5 rounded text-[10px] ${
                      u.rol.includes('Admin') 
                        ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400' 
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    }`}>
                      {u.rol}
                    </span>
                  </td>
                  <td className="p-4 text-center flex justify-center gap-2">
                    <button
                      onClick={() => handleOpenEdit(u)}
                      className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
                    >
                      <PencilLine className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(u.id)}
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

export default Usuarios;
