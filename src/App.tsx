import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  ClipboardEdit,
  Download,
  FileSpreadsheet,
  History,
  Menu,
  Wrench,
  X,
} from 'lucide-react';
import { AlertasPanel } from './components/AlertasPanel';
import { DashboardView } from './components/DashboardView';
import { ExportStudioView } from './components/ExportStudioView';
import { HistorialView } from './components/HistorialView';
import { MantenimientosView } from './components/MantenimientosView';
import { RegistroForm } from './components/RegistroForm';
import { PROTOCOLO_REFERENCIA, generarAlertasDeRegistro } from './ptap/constants';
import { exportarRegistrosAExcel } from './ptap/excelExport';
import {
  FIREBASE_PROJECT_ID,
  eliminarAlertaEnFirestore,
  eliminarMantenimientoEnFirestore,
  eliminarRegistroEnFirestore,
  guardarAlertaEnFirestore,
  guardarConfigAlertasEnFirestore,
  guardarConfigCodigoMantenimiento,
  guardarMantenimientoEnFirestore,
  guardarRegistroEnFirestore,
  suscribirDatosPTAP,
} from './ptap/firebase';
import {
  DEFAULT_CONFIG_ALERTAS,
  enviarNotificacionNavegador,
  guardarUltimoResponsable,
  reproducirSonidoAlerta,
} from './ptap/storage';
import type {
  AlertaSupervisor,
  ConfigAlertas,
  EstadoAlerta,
  MantenimientoItem,
  RegistroPTAP,
  VistaApp,
} from './ptap/types';

const NAV_ITEMS: { id: VistaApp; label: string; icon: typeof BarChart3 }[] = [
  { id: 'dashboard', label: 'Panel de control', icon: BarChart3 },
  { id: 'registro', label: 'Registrar lectura', icon: ClipboardEdit },
  { id: 'historial', label: 'Historial y filtros', icon: History },
  { id: 'alertas', label: 'Alertas', icon: Bell },
  { id: 'exportacion', label: 'Exportar y gráficos', icon: FileSpreadsheet },
  { id: 'mantenimientos', label: 'Mantenimientos', icon: Wrench },
];

const TITULOS_VISTA: Record<VistaApp, { titulo: string; subtitulo: string }> = {
  dashboard: {
    titulo: 'Panel de cumplimiento',
    subtitulo: `Tendencias operativas · ${PROTOCOLO_REFERENCIA.codigo} v${PROTOCOLO_REFERENCIA.version}`,
  },
  registro: {
    titulo: 'Bitácora de operación',
    subtitulo: 'Diligenciamiento de calidad de agua y acciones correctivas',
  },
  historial: {
    titulo: 'Historial de registros',
    subtitulo: 'Consulta detallada con filtrado multicriterio',
  },
  alertas: {
    titulo: 'Alertas de supervisión',
    subtitulo: 'Notificaciones en tiempo real sincronizadas entre dispositivos',
  },
  exportacion: {
    titulo: 'Exportación y gráficos operativos',
    subtitulo: 'Análisis por rango de días y descarga Excel con gráficos incrustados',
  },
  mantenimientos: {
    titulo: 'Mantenimientos e información',
    subtitulo: 'Registro de lavados, calibraciones, cambios de lecho y novedades',
  },
};

export default function App() {
  const [vista, setVista] = useState<VistaApp>('dashboard');
  const [menuAbierto, setMenuAbierto] = useState(false);

  const [registros, setRegistros] = useState<RegistroPTAP[]>([]);
  const [alertas, setAlertas] = useState<AlertaSupervisor[]>([]);
  const [mantenimientos, setMantenimientos] = useState<MantenimientoItem[]>([]);
  const [codigoHash, setCodigoHash] = useState<string | null>(null);
  const [configAlertas, setConfigAlertas] = useState<ConfigAlertas>(DEFAULT_CONFIG_ALERTAS);

  const [sincronizacionLista, setSincronizacionLista] = useState(false);
  const [errorConexion, setErrorConexion] = useState(false);

  const [registroEditando, setRegistroEditando] = useState<RegistroPTAP | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [exportandoRapido, setExportandoRapido] = useState(false);

  const idsAlertasPreviasRef = useRef<Set<string>>(new Set());
  const cargaInicialCompletadaRef = useRef(false);
  const configAlertasRef = useRef<ConfigAlertas>(configAlertas);

  useEffect(() => {
    configAlertasRef.current = configAlertas;
  }, [configAlertas]);

  const mostrarToast = (mensaje: string) => {
    setToast(mensaje);
    window.setTimeout(() => {
      setToast((actual) => (actual === mensaje ? null : actual));
    }, 3200);
  };

  useEffect(() => {
    const desuscribir = suscribirDatosPTAP(
      (datos) => {
        setRegistros(datos.registros);
        setMantenimientos(datos.mantenimientos);
        setCodigoHash(datos.codigoHash);
        setConfigAlertas(datos.configAlertas);
        setAlertas(datos.alertas);
        setSincronizacionLista(true);
        setErrorConexion(false);

        // Detectar nuevas alertas activas provenientes de otros dispositivos en tiempo real
        const actualesIds = new Set(datos.alertas.map((a) => a.id));
        if (cargaInicialCompletadaRef.current) {
          const nuevasActivas = datos.alertas.filter(
            (a) => a.estado === 'activa' && !idsAlertasPreviasRef.current.has(a.id)
          );
          if (nuevasActivas.length > 0) {
            const hayCritica = nuevasActivas.some((a) => a.severidad === 'critica');
            const cfg = configAlertasRef.current;
            if (cfg.sonidoAlerta) {
              reproducirSonidoAlerta(hayCritica ? 'critica' : 'precaucion');
            }
            if (cfg.notificacionesNavegador) {
              enviarNotificacionNavegador(
                hayCritica
                  ? `Alerta crítica PTAP (${nuevasActivas.length})`
                  : `Alerta de precaución PTAP (${nuevasActivas.length})`,
                nuevasActivas.map((a) => `${a.parametroLabel}: ${a.valor}`).join(' · ')
              );
            }
            mostrarToast(
              `Nueva alerta en tiempo real: ${nuevasActivas[0].parametroLabel} (${nuevasActivas[0].valor})`
            );
          }
        } else {
          cargaInicialCompletadaRef.current = true;
        }
        idsAlertasPreviasRef.current = actualesIds;
      },
      (err) => {
        console.error('Error de sincronización con Firestore:', err);
        setErrorConexion(true);
        mostrarToast('Sin conexión con Firebase — revisa tu internet o permisos.');
      }
    );

    return () => {
      desuscribir();
    };
  }, []);

  const alertasActivas = useMemo(
    () => alertas.filter((a) => a.estado === 'activa').length,
    [alertas]
  );

  const ultimoMantenimiento = useMemo(() => {
    if (mantenimientos.length === 0) return null;
    return [...mantenimientos].sort((a, b) =>
      (b.fecha || b.fechaISO).localeCompare(a.fecha || a.fechaISO)
    )[0];
  }, [mantenimientos]);

  const handleGuardarRegistro = async (registro: RegistroPTAP, esEdicion: boolean) => {
    try {
      await guardarRegistroEnFirestore(registro);
      if (registro.responsable_turno) {
        guardarUltimoResponsable(registro.responsable_turno);
      }

      // Sincronizar alertas asociadas al registro en Firestore
      const alertasPreviasDelRegistro = alertas.filter((a) => a.registroId === registro.id);
      const nuevasAlertas = generarAlertasDeRegistro(
        registro,
        configAlertas.notificarPrecaucion
      );
      const nuevosIds = new Set(nuevasAlertas.map((a) => a.id));

      await Promise.all([
        ...nuevasAlertas.map((a) => guardarAlertaEnFirestore(a)),
        ...alertasPreviasDelRegistro
          .filter((prev) => !nuevosIds.has(prev.id))
          .map((prev) => eliminarAlertaEnFirestore(prev.id)),
      ]);

      setRegistroEditando(null);
      if (nuevasAlertas.length > 0 && !esEdicion) {
        mostrarToast(
          `Registro sincronizado en la nube. Se generó ${nuevasAlertas.length} alerta(s).`
        );
      } else {
        mostrarToast(
          esEdicion
            ? 'Registro actualizado en Firebase.'
            : 'Registro guardado en Firebase.'
        );
      }
    } catch (err) {
      console.error('Error al guardar en Firestore:', err);
      mostrarToast('Error al guardar en Firebase — revisa tu conexión e intenta de nuevo.');
    }
  };

  const handleEliminarRegistro = async (id: string) => {
    try {
      const alertasAsociadas = alertas.filter((a) => a.registroId === id);
      await Promise.all([
        eliminarRegistroEnFirestore(id),
        ...alertasAsociadas.map((a) => eliminarAlertaEnFirestore(a.id)),
      ]);
      mostrarToast('Registro eliminado de Firebase.');
    } catch (err) {
      console.error('Error al eliminar registro:', err);
      mostrarToast('No se pudo eliminar el registro.');
    }
  };

  const handleActualizarAlerta = async (
    id: string,
    estado: EstadoAlerta,
    supervisorNombre: string,
    nota: string
  ) => {
    const actual = alertas.find((a) => a.id === id);
    if (!actual) return;
    try {
      const actualizada: AlertaSupervisor = {
        ...actual,
        estado,
        supervisorNombre,
        notaSupervisor: nota || actual.notaSupervisor,
        atendidaISO: estado === 'atendida' ? new Date().toISOString() : actual.atendidaISO,
      };
      await guardarAlertaEnFirestore(actualizada);
      mostrarToast(
        estado === 'atendida' ? 'Alerta marcada como atendida.' : 'Alerta en seguimiento.'
      );
    } catch (err) {
      console.error('Error al actualizar alerta:', err);
      mostrarToast('No se pudo actualizar la alerta en Firebase.');
    }
  };

  const handleGuardarConfigAlertas = async (nuevaConfig: ConfigAlertas) => {
    setConfigAlertas(nuevaConfig);
    try {
      await guardarConfigAlertasEnFirestore(nuevaConfig);
    } catch (err) {
      console.error('Error al guardar config de alertas:', err);
      mostrarToast('No se pudo sincronizar la configuración de alertas.');
    }
  };

  const handleGuardarMantenimiento = async (item: MantenimientoItem) => {
    try {
      await guardarMantenimientoEnFirestore(item);
    } catch (err) {
      console.error('Error al guardar mantenimiento:', err);
      mostrarToast('No se pudo guardar el mantenimiento en Firebase.');
    }
  };

  const handleEliminarMantenimiento = async (id: string) => {
    try {
      await eliminarMantenimientoEnFirestore(id);
    } catch (err) {
      console.error('Error al eliminar mantenimiento:', err);
      mostrarToast('No se pudo eliminar el mantenimiento en Firebase.');
    }
  };

  const handleCambiarCodigoHash = async (hash: string) => {
    try {
      await guardarConfigCodigoMantenimiento(hash);
      setCodigoHash(hash);
    } catch (err) {
      console.error('Error al actualizar código:', err);
      mostrarToast('No se pudo actualizar el código en Firebase.');
    }
  };

  const handleExportarRapido = async () => {
    if (registros.length === 0 && mantenimientos.length === 0) {
      mostrarToast('No hay registros para exportar.');
      return;
    }
    setExportandoRapido(true);
    try {
      await exportarRegistrosAExcel({ registros, alertas, mantenimientos });
      mostrarToast('Archivo Excel exportado.');
    } catch {
      mostrarToast('No se pudo generar el archivo Excel.');
    } finally {
      setExportandoRapido(false);
    }
  };

  const infoVista = TITULOS_VISTA[vista];

  const irAVista = (v: VistaApp) => {
    setVista(v);
    setMenuAbierto(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {menuAbierto && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMenuAbierto(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          menuAbierto ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#C8102E] text-xs font-extrabold tracking-tight text-white"
            >
              SM
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-slate-900">
                San Marino
              </div>
              <div className="truncate text-[11px] font-medium text-slate-500">
                Control PTAP
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMenuAbierto(false)}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const activo = vista === item.id;
            const contador =
              item.id === 'alertas' && alertasActivas > 0
                ? alertasActivas
                : item.id === 'historial'
                ? registros.length
                : item.id === 'mantenimientos'
                ? mantenimientos.length
                : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => irAVista(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  activo
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {contador !== null && contador > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      item.id === 'alertas' && alertasActivas > 0
                        ? activo
                          ? 'text-red-300 font-bold'
                          : 'text-[#C8102E] font-bold'
                        : activo
                        ? 'text-slate-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {contador}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500 space-y-1">
          <div className="font-semibold text-slate-700">{PROTOCOLO_REFERENCIA.codigo}</div>
          <div>Versión {PROTOCOLO_REFERENCIA.version} · {PROTOCOLO_REFERENCIA.fecha}</div>
          <div
            className={`pt-1 font-medium ${
              errorConexion
                ? 'text-red-700'
                : sincronizacionLista
                ? 'text-emerald-700'
                : 'text-slate-500'
            }`}
          >
            {errorConexion
              ? 'Sin conexión a Firebase'
              : sincronizacionLista
              ? `Sincronizado · ${FIREBASE_PROJECT_ID}`
              : `Conectando · ${FIREBASE_PROJECT_ID}...`}
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMenuAbierto(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="hidden sm:inline">Control PTAP</span>
                <span className="hidden sm:inline text-slate-300">/</span>
                <span className="font-semibold text-slate-900 truncate">{infoVista.titulo}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => irAVista('alertas')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                alertasActivas > 0
                  ? 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Bell className="h-3.5 w-3.5" />
              <span>Alertas</span>
              {alertasActivas > 0 && (
                <span className="font-mono font-bold tabular-nums">({alertasActivas})</span>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportarRapido}
              disabled={exportandoRapido || (registros.length === 0 && mantenimientos.length === 0)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A50D25] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              {exportandoRapido ? 'Exportando...' : 'Exportar Excel'}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-6">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {infoVista.titulo}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{infoVista.subtitulo}</p>
          </div>

          {vista === 'dashboard' && (
            <DashboardView
              registros={registros}
              alertas={alertas}
              sincronizacionLista={sincronizacionLista}
              onIrARegistrar={() => irAVista('registro')}
              onIrAAlertas={() => irAVista('alertas')}
            />
          )}

          {vista === 'registro' && (
            <RegistroForm
              registros={registros}
              ultimoMantenimiento={ultimoMantenimiento}
              registroEditando={registroEditando}
              onCancelarEdicion={() => setRegistroEditando(null)}
              onGuardar={handleGuardarRegistro}
            />
          )}

          {vista === 'historial' && (
            <HistorialView
              registros={registros}
              onEditar={(r) => {
                setRegistroEditando(r);
                irAVista('registro');
              }}
              onEliminar={handleEliminarRegistro}
              onIrARegistrar={() => irAVista('registro')}
            />
          )}

          {vista === 'alertas' && (
            <AlertasPanel
              alertas={alertas}
              config={configAlertas}
              onActualizarEstado={handleActualizarAlerta}
              onGuardarConfig={handleGuardarConfigAlertas}
              onNotificar={mostrarToast}
            />
          )}

          {vista === 'exportacion' && (
            <ExportStudioView
              registros={registros}
              alertas={alertas}
              mantenimientos={mantenimientos}
              onNotificar={mostrarToast}
            />
          )}

          {vista === 'mantenimientos' && (
            <MantenimientosView
              mantenimientos={mantenimientos}
              codigoHash={codigoHash}
              onGuardar={handleGuardarMantenimiento}
              onEliminar={handleEliminarMantenimiento}
              onCambiarCodigoHash={handleCambiarCodigoHash}
              onNotificar={mostrarToast}
            />
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
