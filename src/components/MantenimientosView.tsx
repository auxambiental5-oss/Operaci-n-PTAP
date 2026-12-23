import { useMemo, useState } from 'react';
import {
  Edit3,
  KeyRound,
  Lock,
  Plus,
  Search,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  CATEGORIAS_MANTENIMIENTO,
  hashCodigoAcceso,
  textoFechaLocal,
} from '../ptap/constants';
import type { MantenimientoItem } from '../ptap/types';

interface MantenimientosViewProps {
  mantenimientos: MantenimientoItem[];
  codigoHash: string | null;
  onGuardar: (item: MantenimientoItem) => void;
  onEliminar: (id: string) => void;
  onCambiarCodigoHash: (nuevoHash: string) => void;
  onNotificar: (msg: string) => void;
}

const CODIGO_INICIAL = '2026';

export function MantenimientosView({
  mantenimientos,
  codigoHash,
  onGuardar,
  onEliminar,
  onCambiarCodigoHash,
  onNotificar,
}: MantenimientosViewProps) {
  const [autorizado, setAutorizado] = useState(false);
  const [codigoIngresado, setCodigoIngresado] = useState('');
  const [mostrarCambioCodigo, setMostrarCambioCodigo] = useState(false);
  const [nuevoCodigo, setNuevoCodigo] = useState('');
  const [confirmarCodigo, setConfirmarCodigo] = useState('');

  const [editandoItem, setEditandoItem] = useState<MantenimientoItem | null>(null);
  const [fecha, setFecha] = useState(() => textoFechaLocal(new Date()));
  const [categoria, setCategoria] = useState(CATEGORIAS_MANTENIMIENTO[0]);
  const [equipoArea, setEquipoArea] = useState('');
  const [responsable, setResponsable] = useState('');
  const [descripcion, setDescripcion] = useState('');

  const [filtroCategoria, setFiltroCategoria] = useState('Todas');
  const [busqueda, setBusqueda] = useState('');
  const [itemAEliminar, setItemAEliminar] = useState<MantenimientoItem | null>(null);

  const filtrados = useMemo(() => {
    return [...mantenimientos]
      .sort((a, b) => (b.fecha || b.fechaISO).localeCompare(a.fecha || a.fechaISO))
      .filter((m) => {
        if (filtroCategoria !== 'Todas' && m.categoria !== filtroCategoria) return false;
        if (busqueda.trim()) {
          const q = busqueda.toLowerCase();
          if (
            !`${m.categoria} ${m.equipo_area} ${m.descripcion} ${m.responsable} ${m.fecha}`
              .toLowerCase()
              .includes(q)
          ) {
            return false;
          }
        }
        return true;
      });
  }, [mantenimientos, filtroCategoria, busqueda]);

  const limpiar = () => {
    setEditandoItem(null);
    setFecha(textoFechaLocal(new Date()));
    setCategoria(CATEGORIAS_MANTENIMIENTO[0]);
    setEquipoArea('');
    setResponsable('');
    setDescripcion('');
  };

  const handleDesbloquear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codigoIngresado.trim()) return;
    const hashEsperado = codigoHash ?? (await hashCodigoAcceso(CODIGO_INICIAL));
    if ((await hashCodigoAcceso(codigoIngresado)) === hashEsperado) {
      setAutorizado(true);
      setCodigoIngresado('');
      onNotificar('Permiso concedido para editar o eliminar mantenimientos.');
    } else {
      onNotificar('Código incorrecto — acceso denegado.');
    }
  };

  const handleCambiarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!autorizado) return;
    if (nuevoCodigo.trim().length < 4) {
      onNotificar('El nuevo código debe tener al menos 4 caracteres.');
      return;
    }
    if (nuevoCodigo.trim() !== confirmarCodigo.trim()) {
      onNotificar('Los códigos no coinciden.');
      return;
    }
    const h = await hashCodigoAcceso(nuevoCodigo);
    onCambiarCodigoHash(h);
    setNuevoCodigo('');
    setConfirmarCodigo('');
    setMostrarCambioCodigo(false);
    onNotificar('Código de autorización actualizado.');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editandoItem && !autorizado) {
      onNotificar('Desbloquee con el código de autorización para editar.');
      return;
    }
    if (!descripcion.trim()) {
      onNotificar('Describa el trabajo realizado o la información importante.');
      return;
    }
    const item: MantenimientoItem = {
      id: editandoItem ? editandoItem.id : `mant_${Date.now()}`,
      fecha,
      fechaISO: editandoItem ? editandoItem.fechaISO : new Date(`${fecha}T12:00:00`).toISOString(),
      categoria,
      equipo_area: equipoArea.trim() || 'General',
      responsable: responsable.trim() || 'No especificado',
      descripcion: descripcion.trim(),
    };
    onGuardar(item);
    limpiar();
    onNotificar(editandoItem ? 'Mantenimiento actualizado.' : 'Mantenimiento registrado.');
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#C8102E] focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Control de autorización */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-xs">
          {autorizado ? (
            <>
              <Unlock className="h-4 w-4 text-emerald-700" />
              <span className="font-semibold text-emerald-800">Edición y eliminación desbloqueadas</span>
            </>
          ) : (
            <>
              <Lock className="h-4 w-4 text-slate-500" />
              <span className="text-slate-600">
                Crear registros está abierto. Ingrese el código de autorización para editar o eliminar.
              </span>
            </>
          )}
        </div>

        {!autorizado ? (
          <form onSubmit={handleDesbloquear} className="flex items-center gap-2">
            <input
              type="password"
              value={codigoIngresado}
              onChange={(e) => setCodigoIngresado(e.target.value)}
              placeholder="Código"
              className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs focus:border-[#C8102E] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Desbloquear
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMostrarCambioCodigo((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Cambiar código
            </button>
            <button
              type="button"
              onClick={() => setAutorizado(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Bloquear
            </button>
          </div>
        )}
      </div>

      {mostrarCambioCodigo && autorizado && (
        <form
          onSubmit={handleCambiarCodigo}
          className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3 items-end"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nuevo código</label>
            <input
              type="password"
              value={nuevoCodigo}
              onChange={(e) => setNuevoCodigo(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Confirmar código</label>
            <input
              type="password"
              value={confirmarCodigo}
              onChange={(e) => setConfirmarCodigo(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D25] whitespace-nowrap shrink-0"
          >
            Guardar nuevo código
          </button>
        </form>
      )}

      {/* Formulario */}
      <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            {editandoItem ? 'Editar novedad de mantenimiento' : 'Registrar mantenimiento o novedad'}
          </h2>
          {editandoItem && (
            <button
              type="button"
              onClick={limpiar}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              Cancelar edición
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Fecha</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className={`${inputClass} font-mono`}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Categoría</label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className={inputClass}
            >
              {CATEGORIAS_MANTENIMIENTO.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Equipo / área</label>
            <input
              type="text"
              value={equipoArea}
              onChange={(e) => setEquipoArea(e.target.value)}
              placeholder="Ej. Filtro 2, Tanque 1..."
              className={inputClass}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Responsable</label>
            <input
              type="text"
              value={responsable}
              onChange={(e) => setResponsable(e.target.value)}
              placeholder="Nombre del técnico / operador"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Descripción / detalle *
          </label>
          <textarea
            rows={3}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Detalle la actividad realizada, repuestos cambiados, resultados o indicaciones para el equipo..."
            className={inputClass}
            required
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D25] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {editandoItem ? 'Actualizar registro' : 'Guardar mantenimiento'}
          </button>
        </div>
      </form>

      {/* Filtros y lista */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar en mantenimientos..."
            className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#C8102E] focus:outline-none"
          />
        </div>
        <select
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-[#C8102E] focus:outline-none"
        >
          <option value="Todas">Todas las categorías</option>
          {CATEGORIAS_MANTENIMIENTO.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {filtrados.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-10 text-center text-xs text-slate-500">
          No hay registros de mantenimiento para mostrar.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {filtrados.map((m) => (
            <div key={m.id} className="flex flex-wrap items-start justify-between gap-4 p-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-700 tabular-nums">{m.fecha}</span>
                  <span className="text-slate-300">·</span>
                  <span className="font-semibold text-slate-900">{m.categoria}</span>
                  <span className="text-slate-300">·</span>
                  <span>{m.equipo_area}</span>
                  <span className="text-slate-300">·</span>
                  <span>{m.responsable}</span>
                </div>
                <p className="text-sm text-slate-700">{m.descripcion}</p>
              </div>
              {autorizado && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditandoItem(m);
                      setFecha(m.fecha);
                      setCategoria(m.categoria);
                      setEquipoArea(m.equipo_area);
                      setResponsable(m.responsable);
                      setDescripcion(m.descripcion);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    title="Editar"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setItemAEliminar(m)}
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                    title="Eliminar"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {itemAEliminar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-semibold text-slate-900">Eliminar mantenimiento</h3>
            <p className="mt-1.5 text-xs text-slate-600">
              ¿Eliminar el registro <strong>{itemAEliminar.categoria}</strong> del{' '}
              <span className="font-mono">{itemAEliminar.fecha}</span>?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setItemAEliminar(null)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onEliminar(itemAEliminar.id);
                  setItemAEliminar(null);
                  onNotificar('Mantenimiento eliminado.');
                }}
                className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
