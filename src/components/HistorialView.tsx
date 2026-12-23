import { Fragment, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  Filter,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CAMPOS_PUNTOS,
  PUNTOS_MUESTREO,
  evaluarCampo,
  formatearFecha,
  peorEstado,
  tieneCorreccionRegistrada,
} from '../ptap/constants';
import type { FiltrosHistorial, RegistroPTAP } from '../ptap/types';

interface HistorialViewProps {
  registros: RegistroPTAP[];
  onEditar: (registro: RegistroPTAP) => void;
  onEliminar: (id: string) => void;
  onIrARegistrar: () => void;
}

const FILTROS_VACIOS: FiltrosHistorial = {
  busqueda: '',
  fechaDesde: '',
  fechaHasta: '',
  turno: 'todos',
  responsable: 'todos',
  punto: 'todos',
  estado: 'todos',
  estadoCorreccion: 'todos',
  soloDesviaciones: false,
  parametroCritico: 'todos',
};

export function HistorialView({
  registros,
  onEditar,
  onEliminar,
  onIrARegistrar,
}: HistorialViewProps) {
  const [filtros, setFiltros] = useState<FiltrosHistorial>(FILTROS_VACIOS);
  const [mostrarFiltrosAvanzados, setMostrarFiltrosAvanzados] = useState(true);
  const [expandido, setExpandido] = useState<string | null>(null);
  const [aEliminar, setAEliminar] = useState<RegistroPTAP | null>(null);

  const responsablesDisponibles = useMemo(() => {
    const set = new Set<string>();
    registros.forEach((r) => {
      if (r.responsable_turno?.trim()) set.add(r.responsable_turno.trim());
    });
    return [...set].sort();
  }, [registros]);

  const setFiltro = <K extends keyof FiltrosHistorial>(k: K, v: FiltrosHistorial[K]) => {
    setFiltros((prev) => ({ ...prev, [k]: v }));
  };

  const filtrosActivosCount = useMemo(() => {
    let n = 0;
    if (filtros.busqueda.trim()) n += 1;
    if (filtros.fechaDesde) n += 1;
    if (filtros.fechaHasta) n += 1;
    if (filtros.turno !== 'todos') n += 1;
    if (filtros.responsable !== 'todos') n += 1;
    if (filtros.punto !== 'todos') n += 1;
    if (filtros.estado !== 'todos') n += 1;
    if (filtros.estadoCorreccion !== 'todos') n += 1;
    if (filtros.soloDesviaciones) n += 1;
    if (filtros.parametroCritico !== 'todos') n += 1;
    return n;
  }, [filtros]);

  const filtrados = useMemo(() => {
    return [...registros]
      .sort((a, b) => new Date(b.fechaISO).getTime() - new Date(a.fechaISO).getTime())
      .filter((r) => {
        const fechaDia = r.fechaISO.slice(0, 10);
        if (filtros.fechaDesde && fechaDia < filtros.fechaDesde) return false;
        if (filtros.fechaHasta && fechaDia > filtros.fechaHasta) return false;
        if (filtros.turno !== 'todos' && String(r.turno_numero || '') !== filtros.turno) return false;
        if (
          filtros.responsable !== 'todos' &&
          (r.responsable_turno || '').trim() !== filtros.responsable
        ) {
          return false;
        }

        const estado = peorEstado(r);
        if (filtros.soloDesviaciones && estado === 'ok') return false;
        if (filtros.estado !== 'todos' && estado !== filtros.estado) return false;

        if (filtros.punto !== 'todos') {
          const tieneValorPunto = CAMPOS_PUNTOS.some(
            (c) => c.punto === filtros.punto && r[c.id] !== undefined && r[c.id] !== ''
          );
          if (!tieneValorPunto) return false;
        }

        if (filtros.parametroCritico !== 'todos') {
          const campo = CAMPOS_PUNTOS.find((c) => c.id === filtros.parametroCritico);
          if (!campo) return false;
          const ev = evaluarCampo(campo, r[campo.id]);
          if (!ev || ev.clase === 'verde') return false;
        }

        const conCorr = tieneCorreccionRegistrada(r);
        if (filtros.estadoCorreccion === 'con_correccion' && !conCorr) return false;
        if (filtros.estadoCorreccion === 'sin_correccion' && conCorr) return false;
        if (filtros.estadoCorreccion === 'pendiente' && !(estado === 'critico' && !conCorr)) {
          return false;
        }

        if (filtros.busqueda.trim()) {
          const q = filtros.busqueda.toLowerCase();
          const texto = [
            r.responsable_turno,
            r.horario_programado,
            r.observacion_general,
            r.correccion_fuera_norma,
            r.motivo_parada,
            r.equipos_falla,
            r.detalle_falla_equipos,
            ...(r.acciones_correctivas ?? []).flatMap((a) => [a.parametroLabel, ...a.accionesEtiquetas, a.notaAdicional]),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!texto.includes(q)) return false;
        }

        return true;
      });
  }, [registros, filtros]);

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#C8102E] focus:outline-none';

  return (
    <div className="space-y-5">
      {/* Panel de filtros */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Filter className="h-4 w-4 text-slate-500" />
            <span>Filtros de búsqueda</span>
            {filtrosActivosCount > 0 && (
              <span className="font-mono text-xs font-medium text-[#C8102E]">
                ({filtrosActivosCount} {filtrosActivosCount === 1 ? 'activo' : 'activos'})
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {filtrosActivosCount > 0 && (
              <button
                type="button"
                onClick={() => setFiltros(FILTROS_VACIOS)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpiar
              </button>
            )}
            <button
              type="button"
              onClick={() => setMostrarFiltrosAvanzados((v) => !v)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              {mostrarFiltrosAvanzados ? 'Ocultar condiciones' : 'Mostrar condiciones'}
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filtros.busqueda}
                onChange={(e) => setFiltro('busqueda', e.target.value)}
                placeholder="Buscar por operador, acción correctiva, falla u observación..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-[#C8102E] focus:outline-none"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap shrink-0">
              <input
                type="checkbox"
                checked={filtros.soloDesviaciones}
                onChange={(e) => setFiltro('soloDesviaciones', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#C8102E] focus:ring-[#C8102E]"
              />
              Solo desviaciones
            </label>
          </div>

          {mostrarFiltrosAvanzados && (
            <div className="grid gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Desde</label>
                <input
                  type="date"
                  value={filtros.fechaDesde}
                  onChange={(e) => setFiltro('fechaDesde', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Hasta</label>
                <input
                  type="date"
                  value={filtros.fechaHasta}
                  onChange={(e) => setFiltro('fechaHasta', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Turno</label>
                <select
                  value={filtros.turno}
                  onChange={(e) => setFiltro('turno', e.target.value)}
                  className={inputClass}
                >
                  <option value="todos">Todos los turnos</option>
                  <option value="1">Turno 1</option>
                  <option value="2">Turno 2</option>
                  <option value="3">Turno 3</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Responsable</label>
                <select
                  value={filtros.responsable}
                  onChange={(e) => setFiltro('responsable', e.target.value)}
                  className={inputClass}
                >
                  <option value="todos">Todos</option>
                  {responsablesDisponibles.map((resp) => (
                    <option key={resp} value={resp}>
                      {resp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Estado de conformidad</label>
                <select
                  value={filtros.estado}
                  onChange={(e) => setFiltro('estado', e.target.value as FiltrosHistorial['estado'])}
                  className={inputClass}
                >
                  <option value="todos">Todos los estados</option>
                  <option value="ok">Dentro de norma</option>
                  <option value="alerta">Precaución</option>
                  <option value="critico">Fuera de norma</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Punto de muestreo</label>
                <select
                  value={filtros.punto}
                  onChange={(e) => setFiltro('punto', e.target.value)}
                  className={inputClass}
                >
                  <option value="todos">Todos los puntos</option>
                  {PUNTOS_MUESTREO.map((p) => (
                    <option key={p.clave} value={p.clave}>
                      {p.etiquetaCorta}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Parámetro con desviación</label>
                <select
                  value={filtros.parametroCritico}
                  onChange={(e) => setFiltro('parametroCritico', e.target.value)}
                  className={inputClass}
                >
                  <option value="todos">Cualquiera</option>
                  {CAMPOS_PUNTOS.filter((c) => Boolean(c.tipo)).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500">Acción correctiva</label>
                <select
                  value={filtros.estadoCorreccion}
                  onChange={(e) =>
                    setFiltro('estadoCorreccion', e.target.value as FiltrosHistorial['estadoCorreccion'])
                  }
                  className={inputClass}
                >
                  <option value="todos">Todos</option>
                  <option value="con_correccion">Con corrección aplicada</option>
                  <option value="sin_correccion">Sin corrección</option>
                  <option value="pendiente">Fuera de norma sin corrección</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Contador de resultados */}
      <div className="text-xs text-slate-500">
        Mostrando <strong className="font-mono text-slate-900 tabular-nums">{filtrados.length}</strong> de{' '}
        <strong className="font-mono text-slate-900 tabular-nums">{registros.length}</strong> registros
      </div>

      {/* Tabla */}
      {registros.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-slate-900">Aún no hay registros guardados</p>
          <p className="mt-1 text-xs text-slate-500">
            Inicie el diligenciamiento desde la vista de Registro.
          </p>
          <button
            type="button"
            onClick={onIrARegistrar}
            className="mt-4 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D25]"
          >
            Ir a Registrar
          </button>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-slate-900">Sin resultados para estos filtros</p>
          <p className="mt-1 text-xs text-slate-500">
            Ajuste el rango de fechas o limpie las condiciones aplicadas.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Fecha y hora</th>
                  <th className="px-4 py-3 font-semibold">Turno</th>
                  <th className="px-4 py-3 font-semibold">Responsable</th>
                  <th className="px-4 py-3 font-semibold text-right">Turb. Salida</th>
                  <th className="px-4 py-3 font-semibold text-right">Cloro Tq 1</th>
                  <th className="px-4 py-3 font-semibold text-right">Cloro Red</th>
                  <th className="px-4 py-3 font-semibold">Estado</th>
                  <th className="px-4 py-3 font-semibold">Corrección</th>
                  <th className="px-4 py-3 font-semibold text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((r) => {
                  const estado = peorEstado(r);
                  const abierto = expandido === r.id;
                  const conCorr = tieneCorreccionRegistrada(r);
                  return (
                    <Fragment key={r.id}>
                      <tr className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {formatearFecha(r.fechaISO)}
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          T{r.turno_numero || '-'} · {r.horario_programado || '—'}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {r.responsable_turno || '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                          {r.salida_ptap_turb ? `${r.salida_ptap_turb}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                          {r.tanque1_cloro ? `${r.tanque1_cloro}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                          {r.red_distribucion_cloro ? `${r.red_distribucion_cloro}` : '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              estado === 'critico'
                                ? 'text-red-700'
                                : estado === 'alerta'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {estado === 'critico'
                              ? 'Fuera de norma'
                              : estado === 'alerta'
                              ? 'Precaución'
                              : 'Conforme'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {conCorr ? 'Registrada' : estado === 'critico' ? 'Pendiente' : '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setExpandido(abierto ? null : r.id)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              title="Ver detalle"
                            >
                              {abierto ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditar(r)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              title="Editar"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setAEliminar(r)}
                              className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              title="Eliminar"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {abierto && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={9} className="px-5 py-4 space-y-4">
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                              {PUNTOS_MUESTREO.map((p) => {
                                const camposP = CAMPOS_PUNTOS.filter(
                                  (c) => c.punto === p.clave && r[c.id] !== undefined && r[c.id] !== ''
                                );
                                if (camposP.length === 0) return null;
                                return (
                                  <div key={p.clave} className="rounded-lg border border-slate-200 bg-white p-3">
                                    <div className="text-xs font-semibold text-slate-900 mb-2">
                                      {p.etiquetaCorta}
                                    </div>
                                    <div className="space-y-1">
                                      {camposP.map((c) => {
                                        const ev = evaluarCampo(c, r[c.id]);
                                        return (
                                          <div key={c.id} className="flex items-center justify-between text-xs">
                                            <span className="text-slate-500">{c.labelCorto || c.label}</span>
                                            <span
                                              className={`font-mono font-semibold tabular-nums ${
                                                ev?.clase === 'rojo'
                                                  ? 'text-red-700'
                                                  : ev?.clase === 'ambar'
                                                  ? 'text-amber-700'
                                                  : ev?.clase === 'verde'
                                                  ? 'text-emerald-700'
                                                  : 'text-slate-800'
                                              }`}
                                            >
                                              {String(r[c.id])} {c.unidad || ''}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {(r.acciones_correctivas && r.acciones_correctivas.length > 0) ||
                            r.correccion_fuera_norma ? (
                              <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs space-y-2">
                                <div className="font-semibold text-slate-900">
                                  Acciones correctivas registradas (PIP-A-SIG3-02 v07)
                                </div>
                                {r.acciones_correctivas && r.acciones_correctivas.length > 0 ? (
                                  r.acciones_correctivas.map((ac, idx) => (
                                    <div key={idx} className="text-slate-700">
                                      <strong className="text-slate-900">{ac.parametroLabel}</strong> ({ac.valorRegistrado}):{' '}
                                      {ac.accionesEtiquetas.join('; ')}
                                      {ac.notaAdicional ? ` — ${ac.notaAdicional}` : ''}
                                      {ac.requiereVerificacionMin
                                        ? ` [Re-muestreo: ${ac.requiereVerificacionMin} min]`
                                        : ''}
                                    </div>
                                  ))
                                ) : (
                                  <p className="text-slate-700">{r.correccion_fuera_norma}</p>
                                )}
                              </div>
                            ) : null}

                            {(r.observacion_general || r.motivo_parada || r.equipos_falla) && (
                              <div className="grid gap-2 sm:grid-cols-3 text-xs text-slate-600">
                                {r.motivo_parada && (
                                  <div>
                                    <strong className="text-slate-800">Parada:</strong> {r.motivo_parada}
                                  </div>
                                )}
                                {r.equipos_falla && (
                                  <div>
                                    <strong className="text-slate-800">Fallas:</strong> {r.equipos_falla}
                                    {r.detalle_falla_equipos ? ` (${r.detalle_falla_equipos})` : ''}
                                  </div>
                                )}
                                {r.observacion_general && (
                                  <div>
                                    <strong className="text-slate-800">Observación:</strong> {r.observacion_general}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirmación de eliminación */}
      {aEliminar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
            <h3 className="text-sm font-semibold text-slate-900">Eliminar registro</h3>
            <p className="mt-1.5 text-xs text-slate-600">
              ¿Desea eliminar el registro del{' '}
              <strong className="font-mono">{formatearFecha(aEliminar.fechaISO)}</strong> (
              {aEliminar.responsable_turno || 'Sin responsable'})? Esta acción no se puede deshacer.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAEliminar(null)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onEliminar(aEliminar.id);
                  setAEliminar(null);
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
