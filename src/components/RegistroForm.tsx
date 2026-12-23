import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  RotateCcw,
  Save,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import {
  CAMPOS,
  CAMPOS_DOSIFICACION_FLUJOS,
  CAMPOS_PUNTOS,
  EQUIPOS_PLANTA,
  HORARIOS_PROGRAMADOS,
  PROTOCOLO_REFERENCIA,
  PUNTOS_MUESTREO,
  TURNOS,
  calcularHorarioActual,
  evaluarCampo,
  formatearAccionCorrectiva,
  inicioDeSemana,
  obtenerDesviaciones,
  textoFechaLocal,
} from '../ptap/constants';
import { leerUltimoResponsable } from '../ptap/storage';
import type { AccionCorrectivaRegistrada, MantenimientoItem, RegistroPTAP } from '../ptap/types';

interface RegistroFormProps {
  registros: RegistroPTAP[];
  ultimoMantenimiento: MantenimientoItem | null;
  registroEditando: RegistroPTAP | null;
  onCancelarEdicion: () => void;
  onGuardar: (registro: RegistroPTAP, esEdicion: boolean) => void;
}

function crearEstadoInicial(): Record<string, string> {
  const ahora = new Date();
  const horaActual = ahora.getHours();
  const turnoDef = TURNOS['8 horas'].find((t) => horaActual >= t.ini && horaActual < t.fin);
  const base: Record<string, string> = {};
  CAMPOS.forEach((c) => {
    base[c.id] = '';
  });
  base.responsable_turno = leerUltimoResponsable();
  base.turno_duracion = '8 horas';
  base.turno_numero = turnoDef ? String(turnoDef.n) : '1';
  base.horario_programado = calcularHorarioActual(ahora);
  base.hora_registro = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  base.estado_dato = 'Dato tomado';
  return base;
}

export function RegistroForm({
  registros,
  ultimoMantenimiento,
  registroEditando,
  onCancelarEdicion,
  onGuardar,
}: RegistroFormProps) {
  const [valores, setValores] = useState<Record<string, string>>(() => crearEstadoInicial());
  const [puntoActivo, setPuntoActivo] = useState<string>(PUNTOS_MUESTREO[0].clave);
  const [equiposFalla, setEquiposFalla] = useState<string[]>([]);
  const [correccionesMap, setCorreccionesMap] = useState<
    Record<string, { ids: string[]; nota: string; nivelTanquePct?: string }>
  >({});
  const [mostrarDosificacion, setMostrarDosificacion] = useState(true);
  const [mostrarFallas, setMostrarFallas] = useState(false);
  const [mostrarParada, setMostrarParada] = useState(false);
  const [mostrarCalibracion, setMostrarCalibracion] = useState(false);
  const [mostrarObservacion, setMostrarObservacion] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  useEffect(() => {
    if (registroEditando) {
      const cargados: Record<string, string> = {};
      CAMPOS.forEach((c) => {
        const v = registroEditando[c.id];
        cargados[c.id] = v !== undefined && v !== null ? String(v) : '';
      });
      setValores(cargados);
      setEquiposFalla(
        registroEditando.equipos_falla
          ? registroEditando.equipos_falla.split(',').map((s) => s.trim()).filter(Boolean)
          : []
      );
      const corrInit: Record<string, { ids: string[]; nota: string; nivelTanquePct?: string }> = {};
      (registroEditando.acciones_correctivas ?? []).forEach((ac) => {
        corrInit[ac.campoId] = {
          ids: [...ac.accionesIds],
          nota: ac.notaAdicional || '',
          nivelTanquePct: ac.nivelTanquePct || '',
        };
      });
      setCorreccionesMap(corrInit);
      setMostrarFallas(Boolean(registroEditando.equipos_falla || registroEditando.detalle_falla_equipos));
      setMostrarParada(Boolean(registroEditando.motivo_parada));
      setMostrarCalibracion(Boolean(registroEditando.fecha_calibracion));
      setMostrarObservacion(Boolean(registroEditando.observacion_general));
      setErrorForm(null);
    } else {
      setValores(crearEstadoInicial());
      setEquiposFalla([]);
      setCorreccionesMap({});
      setMostrarFallas(false);
      setMostrarParada(false);
      setMostrarCalibracion(false);
      setMostrarObservacion(false);
    }
  }, [registroEditando]);

  const setCampo = (id: string, val: string) => {
    setValores((prev) => ({ ...prev, [id]: val }));
  };

  const ordenadosDesc = useMemo(
    () =>
      [...registros]
        .filter((r) => !registroEditando || r.id !== registroEditando.id)
        .sort((a, b) => new Date(b.fechaISO).getTime() - new Date(a.fechaISO).getTime()),
    [registros, registroEditando]
  );

  const anteriorSalida = useMemo(
    () => ordenadosDesc.find((r) => r.totalizador_salida && !Number.isNaN(parseFloat(r.totalizador_salida))),
    [ordenadosDesc]
  );

  const anteriorConsumo = useMemo(
    () => ordenadosDesc.find((r) => r.totalizador_consumo && !Number.isNaN(parseFloat(r.totalizador_consumo))),
    [ordenadosDesc]
  );

  const deltaAguaTratada = useMemo(() => {
    if (!anteriorSalida || !valores.totalizador_salida) return null;
    const actual = parseFloat(valores.totalizador_salida);
    const prev = parseFloat(anteriorSalida.totalizador_salida || '');
    if (Number.isNaN(actual) || Number.isNaN(prev)) return null;
    return actual - prev;
  }, [anteriorSalida, valores.totalizador_salida]);

  const deltaConsumo = useMemo(() => {
    if (!anteriorConsumo || !valores.totalizador_consumo) return null;
    const actual = parseFloat(valores.totalizador_consumo);
    const prev = parseFloat(anteriorConsumo.totalizador_consumo || '');
    if (Number.isNaN(actual) || Number.isNaN(prev)) return null;
    return actual - prev;
  }, [anteriorConsumo, valores.totalizador_consumo]);

  const resumenPuntos = useMemo(() => {
    let dentro = 0;
    let precaucion = 0;
    let fuera = 0;
    let diligenciados = 0;

    CAMPOS_PUNTOS.forEach((c) => {
      const v = valores[c.id];
      if (v !== '' && v !== undefined) diligenciados += 1;
      if (!c.tipo || !v) return;
      const ev = evaluarCampo(c, v);
      if (!ev) return;
      if (ev.clase === 'verde') dentro += 1;
      else if (ev.clase === 'ambar') precaucion += 1;
      else fuera += 1;
    });

    return { dentro, precaucion, fuera, diligenciados };
  }, [valores]);

  const estadoPorPunto = useMemo(() => {
    const map: Record<string, { ok: number; ambar: number; rojo: number; llenos: number }> = {};
    PUNTOS_MUESTREO.forEach((p) => {
      map[p.clave] = { ok: 0, ambar: 0, rojo: 0, llenos: 0 };
    });
    CAMPOS_PUNTOS.forEach((c) => {
      if (!c.punto) return;
      const val = valores[c.id];
      if (val === '' || val === undefined) return;
      map[c.punto].llenos += 1;
      if (!c.tipo) return;
      const ev = evaluarCampo(c, val);
      if (!ev) return;
      if (ev.clase === 'verde') map[c.punto].ok += 1;
      else if (ev.clase === 'ambar') map[c.punto].ambar += 1;
      else map[c.punto].rojo += 1;
    });
    return map;
  }, [valores]);

  const desviaciones = useMemo(() => obtenerDesviaciones(valores, true), [valores]);
  const desviacionesCriticas = useMemo(
    () => desviaciones.filter((d) => d.clase === 'rojo'),
    [desviaciones]
  );

  const infoCalibracion = useMemo(() => {
    const hoy = new Date();
    const lunes = inicioDeSemana(hoy);
    const domingo = new Date(lunes);
    domingo.setDate(lunes.getDate() + 6);
    domingo.setHours(23, 59, 59, 999);
    const fechas = registros
      .map((r) => r.fecha_calibracion)
      .filter((f): f is string => Boolean(f))
      .map((f) => new Date(`${f}T00:00:00`))
      .sort((a, b) => b.getTime() - a.getTime());
    const deEstaSemana = fechas.find((f) => f >= lunes && f <= domingo);
    return {
      deEstaSemana,
      ultima: fechas[0] ?? null,
    };
  }, [registros]);

  const infoVentana = useMemo(() => {
    const sel = valores.horario_programado || HORARIOS_PROGRAMADOS[0];
    const [hh, mm] = sel.split(':').map(Number);
    const ahora = new Date();
    const diff = ahora.getHours() * 60 + ahora.getMinutes() - (hh * 60 + mm);
    if (diff >= 0 && diff <= 30) {
      return { clase: 'text-emerald-700', texto: 'Dentro de la ventana de registro (30 min)' };
    }
    if (diff < 0) {
      return { clase: 'text-amber-700', texto: 'Horario programado próximo' };
    }
    return { clase: 'text-slate-600', texto: `Han transcurrido ${diff} min desde las ${sel}` };
  }, [valores.horario_programado]);

  const toggleAccionCorrectiva = (campoId: string, opcionId: string) => {
    setCorreccionesMap((prev) => {
      const actual = prev[campoId] ?? { ids: [], nota: '', nivelTanquePct: '' };
      const existe = actual.ids.includes(opcionId);
      const ids = existe ? actual.ids.filter((x) => x !== opcionId) : [...actual.ids, opcionId];
      return { ...prev, [campoId]: { ...actual, ids } };
    });
  };

  const setNotaCorreccion = (campoId: string, nota: string) => {
    setCorreccionesMap((prev) => {
      const actual = prev[campoId] ?? { ids: [], nota: '', nivelTanquePct: '' };
      return { ...prev, [campoId]: { ...actual, nota } };
    });
  };

  const setNivelTanqueCorreccion = (campoId: string, pct: string) => {
    setCorreccionesMap((prev) => {
      const actual = prev[campoId] ?? { ids: [], nota: '', nivelTanquePct: '' };
      return { ...prev, [campoId]: { ...actual, nivelTanquePct: pct } };
    });
    if (campoId.startsWith('tanque1_')) setCampo('nivel_tanque1_pct', pct);
    if (campoId.startsWith('tanque2_')) setCampo('nivel_tanque2_pct', pct);
  };

  const toggleEquipoFalla = (eq: string) => {
    setEquiposFalla((prev) => (prev.includes(eq) ? prev.filter((x) => x !== eq) : [...prev, eq]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);

    if (!valores.responsable_turno?.trim()) {
      setErrorForm('Indique el nombre del responsable del turno antes de guardar.');
      return;
    }

    if (valores.estado_dato === 'Dato no tomado' && !valores.motivo_no_tomado?.trim()) {
      setErrorForm('Debe especificar el motivo cuando el dato no fue tomado.');
      return;
    }

    const faltanCorrecciones = desviacionesCriticas.filter((d) => {
      const c = correccionesMap[d.campoId];
      return !c || (c.ids.length === 0 && !c.nota.trim());
    });

    if (faltanCorrecciones.length > 0 && valores.estado_dato !== 'Dato no tomado') {
      setErrorForm(
        `Seleccione o describa la acción correctiva aplicada para: ${faltanCorrecciones.map((x) => x.label).join(', ')}.`
      );
      return;
    }

    const accionesRegistradas: AccionCorrectivaRegistrada[] = desviaciones
      .map((d) => {
        const sel = correccionesMap[d.campoId];
        const ids = sel?.ids ?? [];
        const nota = sel?.nota?.trim() || '';
        const nivel = sel?.nivelTanquePct?.trim() || '';
        if (d.clase === 'ambar' && ids.length === 0 && !nota && !nivel) return null;
        const etiquetas = d.opcionesSugeridas
          .filter((op) => ids.includes(op.id))
          .map((op) => op.etiqueta);
        const verifMin = d.opcionesSugeridas
          .filter((op) => ids.includes(op.id) && op.requiereSeguimientoMin)
          .reduce<number | undefined>((acc, op) => Math.min(acc ?? 9999, op.requiereSeguimientoMin!), undefined);

        return {
          campoId: d.campoId,
          puntoClave: d.puntoClave,
          parametroLabel: d.label,
          valorRegistrado: d.valor,
          limiteTexto: d.limiteTexto,
          clase: d.clase,
          accionesIds: ids,
          accionesEtiquetas: etiquetas,
          notaAdicional: nota || undefined,
          nivelTanquePct: nivel || undefined,
          requiereVerificacionMin: verifMin ?? d.seguimientoMinutos,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null) as AccionCorrectivaRegistrada[];

    const resumenCorreccion =
      valores.correccion_fuera_norma?.trim() ||
      accionesRegistradas
        .map((a) => {
          const texto = formatearAccionCorrectiva(a);
          return texto ? `${a.parametroLabel}: ${texto}` : '';
        })
        .filter(Boolean)
        .join(' | ');

    const registro: RegistroPTAP = {
      id: registroEditando ? registroEditando.id : Date.now().toString(),
      fechaISO: registroEditando ? registroEditando.fechaISO : new Date().toISOString(),
    };

    CAMPOS.forEach((c) => {
      registro[c.id] = valores[c.id] ?? '';
    });

    registro.correccion_fuera_norma = resumenCorreccion;
    registro.acciones_correctivas = accionesRegistradas;
    registro.equipos_falla = equiposFalla.join(', ');
    if (!mostrarFallas && equiposFalla.length === 0) registro.detalle_falla_equipos = '';
    if (!mostrarParada) registro.motivo_parada = '';
    if (!mostrarObservacion) registro.observacion_general = '';
    if (!mostrarCalibracion) registro.fecha_calibracion = '';
    if (valores.estado_dato === 'Dato tomado') registro.motivo_no_tomado = '';
    registro.consumo_calculado = deltaConsumo !== null ? deltaConsumo.toFixed(2) : '';
    registro.agua_tratada_calculada = deltaAguaTratada !== null ? deltaAguaTratada.toFixed(2) : '';

    onGuardar(registro, Boolean(registroEditando));

    if (!registroEditando) {
      setValores(crearEstadoInicial());
      setEquiposFalla([]);
      setCorreccionesMap({});
      setMostrarFallas(false);
      setMostrarParada(false);
      setMostrarCalibracion(false);
      setMostrarObservacion(false);
      setPuntoActivo(PUNTOS_MUESTREO[0].clave);
    }
  };

  const duracionActual = valores.turno_duracion === '12 horas' ? '12 horas' : '8 horas';
  const opcionesTurno = TURNOS[duracionActual];
  const puntoObj = PUNTOS_MUESTREO.find((p) => p.clave === puntoActivo) ?? PUNTOS_MUESTREO[0];
  const camposDelPunto = CAMPOS_PUNTOS.filter((c) => c.punto === puntoActivo);

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C8102E] focus:outline-none focus:ring-2 focus:ring-[#C8102E]/15 transition-colors';

  const inputNumClass = `${inputClass} font-mono tabular-nums`;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Encabezado de edición o barra de resumen rápido */}
      {registroEditando && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div>
            <span className="font-semibold">Editando registro</span>
            <span className="mx-2 text-amber-600">·</span>
            <span className="font-mono tabular-nums">
              {new Date(registroEditando.fechaISO).toLocaleString('es-CO')}
            </span>
          </div>
          <button
            type="button"
            onClick={onCancelarEdicion}
            className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
          >
            Cancelar edición
          </button>
        </div>
      )}

      {/* Resumen operativo en línea */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4">
        <div className="bg-white px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Parámetros registrados</div>
          <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {resumenPuntos.diligenciados}
          </div>
        </div>
        <div className="bg-white px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Dentro de norma</div>
          <div className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
            {resumenPuntos.dentro}
          </div>
        </div>
        <div className="bg-white px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Precaución</div>
          <div className="mt-1 font-mono text-xl font-semibold text-amber-700 tabular-nums">
            {resumenPuntos.precaucion}
          </div>
        </div>
        <div className="bg-white px-4 py-3">
          <div className="text-xs font-medium text-slate-500">Fuera de norma</div>
          <div className="mt-1 font-mono text-xl font-semibold text-red-700 tabular-nums">
            {resumenPuntos.fuera}
          </div>
        </div>
      </div>

      {/* Recordatorio compacto de último mantenimiento / calibración */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-100/70 px-4 py-2.5 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <Wrench className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          {ultimoMantenimiento ? (
            <span>
              Último mantenimiento: <strong className="text-slate-800">{ultimoMantenimiento.categoria}</strong> ({ultimoMantenimiento.equipo_area || 'General'}) · {ultimoMantenimiento.fecha}
            </span>
          ) : (
            <span>Sin registros de mantenimiento previos</span>
          )}
        </div>
        <div>
          {infoCalibracion.deEstaSemana ? (
            <span className="font-medium text-emerald-700">
              Calibración semanal registrada ({textoFechaLocal(infoCalibracion.deEstaSemana)})
            </span>
          ) : (
            <span className="font-medium text-amber-700">
              Calibración semanal pendiente
            </span>
          )}
        </div>
      </div>

      {/* Paso 1: Datos del turno */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">1. Información del turno y horario</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Referencia operativa {PROTOCOLO_REFERENCIA.codigo} v{PROTOCOLO_REFERENCIA.version} · {PROTOCOLO_REFERENCIA.normativaComplementaria}
          </p>
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="responsable_turno" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Responsable del turno *
            </label>
            <input
              id="responsable_turno"
              type="text"
              value={valores.responsable_turno || ''}
              onChange={(e) => setCampo('responsable_turno', e.target.value)}
              placeholder="Nombre completo del operador"
              className={inputClass}
              required
            />
          </div>

          <div>
            <label htmlFor="turno_duracion" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Duración del turno
            </label>
            <select
              id="turno_duracion"
              value={duracionActual}
              onChange={(e) => {
                setCampo('turno_duracion', e.target.value);
                setCampo('turno_numero', '1');
              }}
              className={inputClass}
            >
              <option value="8 horas">8 horas (3 turnos)</option>
              <option value="12 horas">12 horas (2 turnos)</option>
            </select>
          </div>

          <div>
            <label htmlFor="turno_numero" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Turno
            </label>
            <select
              id="turno_numero"
              value={valores.turno_numero || '1'}
              onChange={(e) => setCampo('turno_numero', e.target.value)}
              className={inputClass}
            >
              {opcionesTurno.map((t) => (
                <option key={t.n} value={String(t.n)}>
                  Turno {t.n} ({String(t.ini).padStart(2, '0')}:00 – {String(t.fin).padStart(2, '0')}:00)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="horario_programado" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Horario programado
            </label>
            <select
              id="horario_programado"
              value={valores.horario_programado || HORARIOS_PROGRAMADOS[0]}
              onChange={(e) => setCampo('horario_programado', e.target.value)}
              className={inputNumClass}
            >
              {HORARIOS_PROGRAMADOS.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
            <p className={`mt-1 text-xs font-medium ${infoVentana.clase}`}>{infoVentana.texto}</p>
          </div>

          <div>
            <label htmlFor="hora_registro" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Hora real de registro
            </label>
            <input
              id="hora_registro"
              type="time"
              value={valores.hora_registro || ''}
              onChange={(e) => setCampo('hora_registro', e.target.value)}
              className={inputNumClass}
            />
          </div>

          <div>
            <label htmlFor="estado_dato" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Estado de toma de datos
            </label>
            <select
              id="estado_dato"
              value={valores.estado_dato || 'Dato tomado'}
              onChange={(e) => setCampo('estado_dato', e.target.value)}
              className={inputClass}
            >
              <option value="Dato tomado">Dato tomado</option>
              <option value="Dato no tomado">Dato no tomado</option>
            </select>
          </div>

          {valores.estado_dato === 'Dato no tomado' && (
            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="motivo_no_tomado" className="mb-1.5 block text-xs font-semibold text-red-700">
                Motivo por el cual no se tomó el dato *
              </label>
              <input
                id="motivo_no_tomado"
                type="text"
                value={valores.motivo_no_tomado || ''}
                onChange={(e) => setCampo('motivo_no_tomado', e.target.value)}
                placeholder="Ej. Parada de captación, mantenimiento de equipo, energía eléctrica..."
                className={inputClass}
                required
              />
            </div>
          )}

          <div>
            <label htmlFor="caudal_bocatoma" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Caudal bocatoma (L/s)
            </label>
            <input
              id="caudal_bocatoma"
              type="number"
              step="0.01"
              value={valores.caudal_bocatoma || ''}
              onChange={(e) => setCampo('caudal_bocatoma', e.target.value)}
              placeholder="0.00"
              className={inputNumClass}
            />
          </div>
        </div>
      </section>

      {/* Paso 2: Puntos de muestreo */}
      {valores.estado_dato !== 'Dato no tomado' && (
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">2. Mediciones por punto de muestreo</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Seleccione un punto para diligenciar. Los límites operacionales de {PROTOCOLO_REFERENCIA.codigo} v{PROTOCOLO_REFERENCIA.version} se validan al instante.
            </p>
          </div>

          {/* Selector de puntos */}
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-2.5 overflow-x-auto">
            <div className="flex items-center gap-1.5 min-w-max">
              {PUNTOS_MUESTREO.map((p) => {
                const st = estadoPorPunto[p.clave];
                const activo = puntoActivo === p.clave;
                return (
                  <button
                    key={p.clave}
                    type="button"
                    onClick={() => setPuntoActivo(p.clave)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      activo
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{p.etiquetaCorta}</span>
                    {st.rojo > 0 ? (
                      <span className={`font-mono text-[11px] ${activo ? 'text-red-300' : 'text-red-700'}`}>
                        ({st.rojo}!)
                      </span>
                    ) : st.ambar > 0 ? (
                      <span className={`font-mono text-[11px] ${activo ? 'text-amber-300' : 'text-amber-700'}`}>
                        ({st.ambar}*)
                      </span>
                    ) : st.llenos > 0 ? (
                      <span className={`font-mono text-[11px] ${activo ? 'text-emerald-300' : 'text-emerald-700'}`}>
                        ({st.llenos})
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Campos del punto activo */}
          <div className="p-5">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">{puntoObj.etiqueta}</h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                {puntoObj.turbLimiteNota && <span>Turbiedad: {puntoObj.turbLimiteNota}</span>}
                {puntoObj.colorLimite !== undefined && <span>Color: &lt; {puntoObj.colorLimite} UPC</span>}
                {puntoObj.durezaLimite !== undefined && <span>Dureza: &lt; {puntoObj.durezaLimite} mg/L</span>}
                {puntoObj.cloro && (
                  <span>
                    Cloro: {puntoObj.cloroMin} – {puntoObj.cloroMax} mgCl/L
                  </span>
                )}
              </div>
            </div>

            {puntoObj.clave === 'red_distribucion' && (
              <p className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
                Nota de protocolo {PROTOCOLO_REFERENCIA.codigo}: la tabla indica límite operacional de cloro residual{' '}
                <strong>0,5 – 1 mgCl/L</strong> y ajuste de dosificadora por encima de <strong>1,5 mgCl/L</strong>. Se marca precaución entre 1,0 y 1,5 mgCl/L.
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {camposDelPunto.map((c) => {
                const val = valores[c.id] || '';
                const ev = evaluarCampo(c, val);
                return (
                  <div key={c.id}>
                    <label htmlFor={c.id} className="mb-1.5 flex items-baseline justify-between gap-2 text-xs font-semibold text-slate-700">
                      <span>{c.labelCorto || c.label}</span>
                      {c.unidad && <span className="font-mono font-normal text-slate-400">{c.unidad}</span>}
                    </label>
                    <input
                      id={c.id}
                      type="number"
                      step={c.step || '0.01'}
                      value={val}
                      onChange={(e) => setCampo(c.id, e.target.value)}
                      placeholder="—"
                      className={`${inputNumClass} ${
                        ev?.clase === 'rojo'
                          ? 'border-red-400 bg-red-50/40 focus:border-red-600 focus:ring-red-200'
                          : ev?.clase === 'ambar'
                          ? 'border-amber-400 bg-amber-50/40 focus:border-amber-600 focus:ring-amber-200'
                          : ev?.clase === 'verde'
                          ? 'border-emerald-300 bg-emerald-50/20'
                          : ''
                      }`}
                    />
                    {ev ? (
                      <div
                        className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                          ev.clase === 'verde'
                            ? 'text-emerald-700'
                            : ev.clase === 'ambar'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }`}
                      >
                        {ev.clase === 'verde' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{ev.texto}</span>
                      </div>
                    ) : c.tipo === 'ph' ? (
                      <p className="mt-1.5 text-xs text-slate-400">Rango: 6,5 – 9,0</p>
                    ) : c.tipo === 'turb' && c.turbLimite !== undefined && c.turbLimite !== null ? (
                      <p className="mt-1.5 text-xs text-slate-400">Límite: &lt; {c.turbLimite} NTU</p>
                    ) : c.tipo === 'cloro' ? (
                      <p className="mt-1.5 text-xs text-slate-400">
                        Límite: {c.cloroMin} – {c.cloroMax} mgCl/L
                      </p>
                    ) : c.tipo === 'color' ? (
                      <p className="mt-1.5 text-xs text-slate-400">Límite: &lt; {c.colorLimite} UPC</p>
                    ) : c.tipo === 'dureza' ? (
                      <p className="mt-1.5 text-xs text-slate-400">Límite: &lt; {c.durezaLimite} mg/L</p>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* Navegación rápida entre puntos */}
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  const idx = PUNTOS_MUESTREO.findIndex((p) => p.clave === puntoActivo);
                  if (idx > 0) setPuntoActivo(PUNTOS_MUESTREO[idx - 1].clave);
                }}
                disabled={puntoActivo === PUNTOS_MUESTREO[0].clave}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Punto anterior
              </button>
              <span className="text-xs text-slate-500">
                {PUNTOS_MUESTREO.findIndex((p) => p.clave === puntoActivo) + 1} de {PUNTOS_MUESTREO.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  const idx = PUNTOS_MUESTREO.findIndex((p) => p.clave === puntoActivo);
                  if (idx < PUNTOS_MUESTREO.length - 1) setPuntoActivo(PUNTOS_MUESTREO[idx + 1].clave);
                }}
                disabled={puntoActivo === PUNTOS_MUESTREO[PUNTOS_MUESTREO.length - 1].clave}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Siguiente punto
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Paso 3: Panel dinámico de desviaciones y acciones correctivas PIP-A-SIG3-02 */}
      {desviaciones.length > 0 && (
        <section className="rounded-lg border border-red-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-100 bg-red-50/60 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-red-700 shrink-0" />
              <h2 className="text-sm font-semibold text-red-900">
                3. Desviaciones detectadas y acciones correctivas ({PROTOCOLO_REFERENCIA.codigo} v{PROTOCOLO_REFERENCIA.version})
              </h2>
            </div>
            <span className="text-xs font-medium text-red-800">
              {desviacionesCriticas.length} fuera de norma · {desviaciones.length - desviacionesCriticas.length} en precaución
            </span>
          </div>

          <div className="divide-y divide-slate-200">
            {desviaciones.map((d) => {
              const sel = correccionesMap[d.campoId] ?? { ids: [], nota: '', nivelTanquePct: '' };
              const requiereNivel = d.opcionesSugeridas.some((o) => o.requiereNivelTanque);
              return (
                <div key={d.campoId} className="p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{d.label}</h3>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Valor medido:{' '}
                        <span className={`font-mono font-semibold tabular-nums ${d.clase === 'rojo' ? 'text-red-700' : 'text-amber-700'}`}>
                          {d.valor}
                        </span>
                        <span className="mx-2 text-slate-300">·</span>
                        <span>Límite operacional: {d.limiteTexto}</span>
                        <span className="mx-2 text-slate-300">·</span>
                        <span className={d.clase === 'rojo' ? 'font-semibold text-red-700' : 'font-semibold text-amber-700'}>
                          {d.condicionTexto}
                        </span>
                      </p>
                    </div>
                    {d.seguimientoMinutos && (
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>Requiere re-muestreo en {d.seguimientoMinutos} min</span>
                      </div>
                    )}
                  </div>

                  {requiereNivel && (
                    <div className="mt-3 max-w-xs">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nivel actual del tanque (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={sel.nivelTanquePct || ''}
                        onChange={(e) => setNivelTanqueCorreccion(d.campoId, e.target.value)}
                        placeholder="Ej. 45"
                        className={inputNumClass}
                      />
                    </div>
                  )}

                  {d.opcionesSugeridas.length > 0 ? (
                    <>
                      <p className="mt-3 text-xs font-semibold text-slate-700">
                        Seleccione las acciones correctivas ejecutadas o escriba una diferente abajo:
                      </p>
                      <div className="mt-2 space-y-2">
                        {d.opcionesSugeridas.map((op) => {
                          const marcado = sel.ids.includes(op.id);
                          return (
                            <label
                              key={op.id}
                              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                                marcado
                                  ? 'border-[#C8102E] bg-[#FDF2F4]'
                                  : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/70'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={marcado}
                                onChange={() => toggleAccionCorrectiva(d.campoId, op.id)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#C8102E] focus:ring-[#C8102E]"
                              />
                              <div className="text-xs">
                                <div className="font-semibold text-slate-900">{op.etiqueta}</div>
                                <div className="mt-0.5 text-slate-600">{op.detalle}</div>
                              </div>
                            </label>
                          );
                        })}
                      </div>

                      <div className="mt-3">
                        <label
                          htmlFor={`corr_nota_${d.campoId}`}
                          className="mb-1 block text-xs font-medium text-slate-600"
                        >
                          Otra acción realizada o detalle adicional{' '}
                          {d.clase === 'rojo' && sel.ids.length === 0
                            ? '(obligatorio si no marca una opción)'
                            : '(opcional)'}
                        </label>
                        <textarea
                          id={`corr_nota_${d.campoId}`}
                          rows={2}
                          value={sel.nota}
                          onChange={(e) => setNotaCorreccion(d.campoId, e.target.value)}
                          placeholder="Si realizó otra acción distinta a las opciones anteriores, escríbala aquí (hora, ajuste, verificación o novedad)..."
                          className={inputClass}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="mt-3">
                      <p className="mb-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900">
                        Este parámetro no cuenta con opciones de corrección predeterminadas en el catálogo. Describa directamente qué acción se realizó.
                      </p>
                      <label
                        htmlFor={`corr_nota_${d.campoId}`}
                        className="mb-1 block text-xs font-semibold text-slate-800"
                      >
                        ¿Qué acción correctiva se realizó?{d.clase === 'rojo' ? ' *' : ''}
                      </label>
                      <textarea
                        id={`corr_nota_${d.campoId}`}
                        rows={3}
                        value={sel.nota}
                        onChange={(e) => setNotaCorreccion(d.campoId, e.target.value)}
                        placeholder="Describa la acción realizada para corregir el parámetro fuera de norma (hora, ajuste efectuado, equipo revisado, resultado de verificación)..."
                        className={`${inputClass} ${
                          d.clase === 'rojo' && !sel.nota.trim()
                            ? 'border-amber-400 bg-amber-50/30'
                            : ''
                        }`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="border-t border-slate-100 bg-slate-50 px-5 py-2.5 text-xs text-slate-600">
            Al guardar este registro se generará automáticamente una alerta en tiempo real en el módulo de <strong>Alertas</strong> para los supervisores.
          </div>
        </section>
      )}

      {/* Paso 4: Dosificación, flujos y totalizadores */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setMostrarDosificacion((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-3.5 text-left"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {desviaciones.length > 0 ? '4.' : '3.'} Dosificación, flujos y totalizadores
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Porcentaje de bombas, dosis química, caudales y cálculo automático de m³ producidos y consumidos.
            </p>
          </div>
          {mostrarDosificacion ? (
            <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
          )}
        </button>

        {mostrarDosificacion && (
          <div className="border-t border-slate-100 p-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CAMPOS_DOSIFICACION_FLUJOS.map((c) => (
                <div key={c.id}>
                  <label htmlFor={c.id} className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {c.label}
                  </label>
                  <input
                    id={c.id}
                    type="number"
                    step="0.01"
                    value={valores[c.id] || ''}
                    onChange={(e) => setCampo(c.id, e.target.value)}
                    placeholder="—"
                    className={inputNumClass}
                  />
                </div>
              ))}
            </div>

            {(deltaAguaTratada !== null || deltaConsumo !== null) && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div>
                  <span className="text-slate-500">Agua tratada producida desde lectura anterior:</span>{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {deltaAguaTratada !== null ? `${deltaAguaTratada.toFixed(2)} m³` : '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Consumo registrado desde lectura anterior:</span>{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {deltaConsumo !== null ? `${deltaConsumo.toFixed(2)} m³` : '—'}
                  </strong>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Paso 5: Novedades opcionales */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">
          {desviaciones.length > 0 ? '5.' : '4.'} Novedades operativas y calibración
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMostrarParada((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mostrarParada
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Parada / arranque de planta
          </button>
          <button
            type="button"
            onClick={() => setMostrarFallas((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mostrarFallas
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Falla de equipos
          </button>
          <button
            type="button"
            onClick={() => setMostrarCalibracion((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mostrarCalibracion
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Calibración de equipos
          </button>
          <button
            type="button"
            onClick={() => setMostrarObservacion((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mostrarObservacion
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Observación general
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {mostrarParada && (
            <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Hora arranque tratamiento</label>
                <input
                  type="time"
                  value={valores.hora_arranque_tratamiento || ''}
                  onChange={(e) => setCampo('hora_arranque_tratamiento', e.target.value)}
                  className={inputNumClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Hora finalización tratamiento</label>
                <input
                  type="time"
                  value={valores.hora_finalizacion_tratamiento || ''}
                  onChange={(e) => setCampo('hora_finalizacion_tratamiento', e.target.value)}
                  className={inputNumClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Motivo de parada</label>
                <input
                  type="text"
                  value={valores.motivo_parada || ''}
                  onChange={(e) => setCampo('motivo_parada', e.target.value)}
                  placeholder="Ej. Alta turbiedad en fuente"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {mostrarFallas && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-700">Equipos con falla / sin medición:</div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {EQUIPOS_PLANTA.map((eq) => (
                  <label key={eq} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={equiposFalla.includes(eq)}
                      onChange={() => toggleEquipoFalla(eq)}
                      className="h-4 w-4 rounded border-slate-300 text-[#C8102E] focus:ring-[#C8102E]"
                    />
                    <span>{eq}</span>
                  </label>
                ))}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Detalle de la falla</label>
                <textarea
                  rows={2}
                  value={valores.detalle_falla_equipos || ''}
                  onChange={(e) => setCampo('detalle_falla_equipos', e.target.value)}
                  placeholder="Describa la falla, impacto en medición y si fue reportada a mantenimiento."
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {mostrarCalibracion && (
            <div className="max-w-xs rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Fecha calibración equipos de laboratorio
              </label>
              <input
                type="date"
                value={valores.fecha_calibracion || ''}
                onChange={(e) => setCampo('fecha_calibracion', e.target.value)}
                className={inputNumClass}
              />
            </div>
          )}

          {mostrarObservacion && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Observaciones generales</label>
              <textarea
                rows={3}
                value={valores.observacion_general || ''}
                onChange={(e) => setCampo('observacion_general', e.target.value)}
                placeholder="Notas adicionales relevantes para el relevo de turno."
                className={inputClass}
              />
            </div>
          )}
        </div>
      </section>

      {errorForm && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {errorForm}
        </div>
      )}

      {/* Acciones finales */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        <button
          type="button"
          onClick={() => {
            if (registroEditando) {
              onCancelarEdicion();
            } else {
              setValores(crearEstadoInicial());
              setEquiposFalla([]);
              setCorreccionesMap({});
              setErrorForm(null);
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-4 w-4" />
          {registroEditando ? 'Cancelar' : 'Limpiar formulario'}
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-[#C8102E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#A50D25] transition-colors whitespace-nowrap shrink-0"
        >
          <Save className="h-4 w-4" />
          {registroEditando ? 'Actualizar registro' : 'Guardar registro'}
        </button>
      </div>
    </form>
  );
}
