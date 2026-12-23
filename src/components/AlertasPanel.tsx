import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatearFecha } from '../ptap/constants';
import type {
  AlertaSupervisor,
  ConfigAlertas,
  ContactoSupervisor,
  EstadoAlerta,
} from '../ptap/types';

interface AlertasPanelProps {
  alertas: AlertaSupervisor[];
  config: ConfigAlertas;
  onActualizarEstado: (
    id: string,
    estado: EstadoAlerta,
    supervisorNombre: string,
    nota: string
  ) => void;
  onGuardarConfig: (config: ConfigAlertas) => void;
  onNotificar: (msg: string) => void;
}

export function AlertasPanel({
  alertas,
  config,
  onActualizarEstado,
  onGuardarConfig,
  onNotificar,
}: AlertasPanelProps) {
  const [filtroEstado, setFiltroEstado] = useState<'todas' | EstadoAlerta>('activa');
  const [filtroSeveridad, setFiltroSeveridad] = useState<'todas' | 'critica' | 'precaucion'>('todas');
  const [alertaSeleccionada, setAlertaSeleccionada] = useState<string | null>(null);
  const [supervisorNombre, setSupervisorNombre] = useState(
    config.supervisores[0]?.nombre || 'Supervisor de Calidad'
  );
  const [notaCierre, setNotaCierre] = useState('');
  const [mostrarConfig, setMostrarConfig] = useState(false);

  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoCargo, setNuevoCargo] = useState('');
  const [nuevoCorreo, setNuevoCorreo] = useState('');
  const [nuevoTelefono, setNuevoTelefono] = useState('');

  const conteos = useMemo(() => {
    const activas = alertas.filter((a) => a.estado === 'activa').length;
    const seguimiento = alertas.filter((a) => a.estado === 'en_seguimiento').length;
    const atendidas = alertas.filter((a) => a.estado === 'atendida').length;
    return { activas, seguimiento, atendidas };
  }, [alertas]);

  const filtradas = useMemo(() => {
    return [...alertas]
      .sort((a, b) => new Date(b.fechaISO).getTime() - new Date(a.fechaISO).getTime())
      .filter((a) => {
        if (filtroEstado !== 'todas' && a.estado !== filtroEstado) return false;
        if (filtroSeveridad !== 'todas' && a.severidad !== filtroSeveridad) return false;
        return true;
      });
  }, [alertas, filtroEstado, filtroSeveridad]);

  const toggleNotificacionesNavegador = async () => {
    if (!config.notificacionesNavegador) {
      if (!('Notification' in window)) {
        onNotificar('Este navegador no soporta notificaciones de escritorio.');
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        onGuardarConfig({ ...config, notificacionesNavegador: true });
        onNotificar('Notificaciones en tiempo real activadas en este navegador.');
      } else {
        onNotificar('Permiso de notificaciones denegado por el navegador.');
      }
    } else {
      onGuardarConfig({ ...config, notificacionesNavegador: false });
      onNotificar('Notificaciones del navegador desactivadas.');
    }
  };

  const agregarSupervisor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoNombre.trim() || !nuevoCorreo.trim()) return;
    const contacto: ContactoSupervisor = {
      id: `sup_${Date.now()}`,
      nombre: nuevoNombre.trim(),
      cargo: nuevoCargo.trim() || 'Supervisor',
      correo: nuevoCorreo.trim(),
      telefono: nuevoTelefono.trim(),
      activo: true,
    };
    onGuardarConfig({
      ...config,
      supervisores: [...config.supervisores, contacto],
    });
    setNuevoNombre('');
    setNuevoCargo('');
    setNuevoCorreo('');
    setNuevoTelefono('');
    onNotificar('Supervisor agregado al directorio de alertas.');
  };

  const eliminarSupervisor = (id: string) => {
    onGuardarConfig({
      ...config,
      supervisores: config.supervisores.filter((s) => s.id !== id),
    });
  };

  const gestionarAlerta = (alerta: AlertaSupervisor, estadoDestino: EstadoAlerta) => {
    onActualizarEstado(alerta.id, estadoDestino, supervisorNombre.trim() || 'Supervisor', notaCierre.trim());
    setAlertaSeleccionada(null);
    setNotaCierre('');
  };

  const minutosRestantes = (venceISO?: string): string | null => {
    if (!venceISO) return null;
    const diffMin = Math.round((new Date(venceISO).getTime() - Date.now()) / 60_000);
    if (diffMin > 0) return `Vence en ${diffMin} min`;
    return `Verificación vencida hace ${Math.abs(diffMin)} min`;
  };

  return (
    <div className="space-y-6">
      {/* KPIs de alertas */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-3">
        <div className="bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Alertas activas</div>
          <div className="mt-1 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {conteos.activas}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Pendientes de revisión</div>
        </div>
        <div className="bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">En seguimiento</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {conteos.seguimiento}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Re-muestreo o ajuste en curso</div>
        </div>
        <div className="bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Atendidas y cerradas</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {conteos.atendidas}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Verificadas por supervisión</div>
        </div>
      </div>

      {/* Barra de controles */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {([
              ['activa', `Activas (${conteos.activas})`],
              ['en_seguimiento', `Seguimiento (${conteos.seguimiento})`],
              ['atendida', `Atendidas (${conteos.atendidas})`],
              ['todas', `Todas (${alertas.length})`],
            ] as const).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFiltroEstado(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  filtroEstado === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <select
            value={filtroSeveridad}
            onChange={(e) => setFiltroSeveridad(e.target.value as 'todas' | 'critica' | 'precaucion')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#C8102E] focus:outline-none"
          >
            <option value="todas">Todas las severidades</option>
            <option value="critica">Solo críticas</option>
            <option value="precaucion">Solo precaución</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleNotificacionesNavegador}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              config.notificacionesNavegador
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {config.notificacionesNavegador ? (
              <Bell className="h-3.5 w-3.5" />
            ) : (
              <BellOff className="h-3.5 w-3.5" />
            )}
            {config.notificacionesNavegador ? 'Avisos activos' : 'Activar avisos'}
          </button>

          <button
            type="button"
            onClick={() => onGuardarConfig({ ...config, sonidoAlerta: !config.sonidoAlerta })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {config.sonidoAlerta ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            {config.sonidoAlerta ? 'Sonido activo' : 'Sin sonido'}
          </button>

          <button
            type="button"
            onClick={() => setMostrarConfig((v) => !v)}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Supervisores ({config.supervisores.length})
          </button>
        </div>
      </div>

      {/* Configuración de destinatarios */}
      {mostrarConfig && (
        <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Directorio de supervisores para alertas</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Los avisos en vivo funcionan ahora dentro del sistema y en notificaciones del navegador. El envío automático por correo o WhatsApp requiere conectar un proveedor externo (SMTP / API).
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.notificarPrecaucion}
                onChange={(e) =>
                  onGuardarConfig({ ...config, notificarPrecaucion: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#C8102E] focus:ring-[#C8102E]"
              />
              Generar alertas también en precaución
            </label>
          </div>

          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {config.supervisores.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{s.nombre}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span className="text-slate-600">{s.cargo}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span className="font-mono text-slate-600">{s.correo}</span>
                  {s.telefono && (
                    <>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="font-mono text-slate-600">{s.telefono}</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => eliminarSupervisor(s.id)}
                  className="text-slate-400 hover:text-red-700 p-1"
                  aria-label={`Eliminar ${s.nombre}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={agregarSupervisor} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              value={nuevoNombre}
              onChange={(e) => setNuevoNombre(e.target.value)}
              placeholder="Nombre completo"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#C8102E] focus:outline-none"
              required
            />
            <input
              type="text"
              value={nuevoCargo}
              onChange={(e) => setNuevoCargo(e.target.value)}
              placeholder="Cargo"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#C8102E] focus:outline-none"
            />
            <input
              type="email"
              value={nuevoCorreo}
              onChange={(e) => setNuevoCorreo(e.target.value)}
              placeholder="correo@sanmarino.com.co"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#C8102E] focus:outline-none"
              required
            />
            <input
              type="tel"
              value={nuevoTelefono}
              onChange={(e) => setNuevoTelefono(e.target.value)}
              placeholder="Teléfono (opcional)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#C8102E] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C8102E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#A50D25] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar
            </button>
          </form>
        </section>
      )}

      {/* Listado de alertas */}
      {filtradas.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
          <h3 className="mt-3 text-sm font-semibold text-slate-900">
            No hay alertas en esta vista
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Cuando se registre un parámetro fuera de límite o en precaución, aparecerá aquí automáticamente para supervisión.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
          {filtradas.map((a) => {
            const abierto = alertaSeleccionada === a.id;
            const vencimiento = a.estado !== 'atendida' ? minutosRestantes(a.verificacionVenceISO) : null;
            return (
              <div key={a.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          a.severidad === 'critica' ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {a.severidad === 'critica' ? 'Crítica' : 'Precaución'}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-600">{a.puntoEtiqueta}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {formatearFecha(a.fechaISO)}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-medium text-slate-700">
                        {a.estado === 'atendida'
                          ? 'Atendida'
                          : a.estado === 'en_seguimiento'
                          ? 'En seguimiento'
                          : 'Activa'}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-slate-900">
                      {a.parametroLabel}:{' '}
                      <span
                        className={`font-mono tabular-nums ${
                          a.severidad === 'critica' ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {a.valor}
                      </span>{' '}
                      <span className="font-normal text-slate-500">(límite {a.limiteTexto})</span>
                    </h3>

                    <p className="text-xs text-slate-600">
                      Responsable: {a.responsableTurno} · {a.turnoInfo}
                    </p>

                    {a.accionesAplicadas.length > 0 && (
                      <div className="pt-1 text-xs text-slate-700">
                        <span className="font-semibold">Acción registrada:</span>{' '}
                        {a.accionesAplicadas.join(' · ')}
                      </div>
                    )}

                    {vencimiento && (
                      <div className="flex items-center gap-1.5 pt-1 text-xs font-semibold text-amber-800">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>{vencimiento}</span>
                      </div>
                    )}

                    {a.supervisorNombre && (
                      <div className="pt-1 text-xs text-slate-500">
                        <UserCheck className="mr-1 inline h-3.5 w-3.5 text-emerald-700" />
                        Gestionado por <strong className="text-slate-700">{a.supervisorNombre}</strong>
                        {a.notaSupervisor ? ` — ${a.notaSupervisor}` : ''}
                      </div>
                    )}
                  </div>

                  {a.estado !== 'atendida' && (
                    <button
                      type="button"
                      onClick={() => setAlertaSeleccionada(abierto ? null : a.id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      {abierto ? 'Cerrar' : 'Gestionar'}
                    </button>
                  )}
                </div>

                {abierto && (
                  <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Supervisor que atiende
                        </label>
                        <input
                          type="text"
                          value={supervisorNombre}
                          onChange={(e) => setSupervisorNombre(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#C8102E] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Nota de verificación / cierre
                        </label>
                        <input
                          type="text"
                          value={notaCierre}
                          onChange={(e) => setNotaCierre(e.target.value)}
                          placeholder="Ej. Re-muestreo conforme (0.42 NTU)."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#C8102E] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => gestionarAlerta(a, 'en_seguimiento')}
                        className="rounded-lg border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50 whitespace-nowrap shrink-0"
                      >
                        Marcar en seguimiento
                      </button>
                      <button
                        type="button"
                        onClick={() => gestionarAlerta(a, 'atendida')}
                        className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        Marcar como atendida
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
