import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, ClipboardPlus } from 'lucide-react';
import {
  CAMPOS_PUNTOS,
  MAPA_PUNTOS,
  PUNTOS_MUESTREO,
  calcularCumplimiento,
  evaluarCampo,
  formatearFechaCorta,
  formatearHora,
  obtenerValorLimiteNumerico,
  textoFechaLocal,
} from '../ptap/constants';
import { calcularBalanceFlujos } from '../ptap/flujos';
import type { AlertaSupervisor, RegistroPTAP } from '../ptap/types';

interface DashboardViewProps {
  registros: RegistroPTAP[];
  alertas: AlertaSupervisor[];
  sincronizacionLista: boolean;
  onIrARegistrar: () => void;
  onIrAAlertas: () => void;
}

type RangoDias = '1' | '7' | '14' | '30' | 'todo' | 'personalizado';

const COLOR_VERDE = '#16A34A';
const COLOR_AMBAR = '#D97706';
const COLOR_ROJO = '#DC2626';
const COLOR_LINEA = '#0F172A';

export function DashboardView({
  registros,
  alertas,
  sincronizacionLista,
  onIrARegistrar,
  onIrAAlertas,
}: DashboardViewProps) {
  const [rango, setRango] = useState<RangoDias>('14');
  const [fechaDesde, setFechaDesde] = useState(() =>
    textoFechaLocal(new Date(Date.now() - 13 * 86_400_000))
  );
  const [fechaHasta, setFechaHasta] = useState(() => textoFechaLocal(new Date()));
  const [puntoTendencia, setPuntoTendencia] = useState<string>('salida_ptap');
  const [parametroTendencia, setParametroTendencia] = useState<string>('salida_ptap_turb');
  const [agrupacionBalance, setAgrupacionBalance] = useState<'auto' | 'dia' | 'lectura' | 'acumulado'>('auto');
  const [vistaRelacion, setVistaRelacion] = useState<'serie' | 'resumen'>('serie');

  const aplicarRangoRapido = (nuevo: Exclude<RangoDias, 'personalizado'>) => {
    setRango(nuevo);
    if (nuevo === 'todo') {
      setFechaDesde('');
      setFechaHasta('');
    } else {
      const dias = Number(nuevo);
      setFechaDesde(textoFechaLocal(new Date(Date.now() - (dias - 1) * 86_400_000)));
      setFechaHasta(textoFechaLocal(new Date()));
    }
  };

  const esUnSoloDia = Boolean(fechaDesde && fechaHasta && fechaDesde === fechaHasta);

  const camposTendenciaDelPunto = useMemo(
    () => CAMPOS_PUNTOS.filter((c) => c.punto === puntoTendencia && Boolean(c.tipo)),
    [puntoTendencia]
  );

  const campoActivo = useMemo(() => {
    const exacto = camposTendenciaDelPunto.find((c) => c.id === parametroTendencia);
    return exacto ?? camposTendenciaDelPunto[0];
  }, [camposTendenciaDelPunto, parametroTendencia]);

  const registrosFiltrados = useMemo(() => {
    const sorted = [...registros].sort(
      (a, b) => new Date(a.fechaISO).getTime() - new Date(b.fechaISO).getTime()
    );
    if (rango === 'todo') return sorted;
    if (rango === 'personalizado' || rango === '1') {
      return sorted.filter((r) => {
        const dia = textoFechaLocal(new Date(r.fechaISO));
        if (fechaDesde && dia < fechaDesde) return false;
        if (fechaHasta && dia > fechaHasta) return false;
        return true;
      });
    }
    const dias = Number(rango);
    const desdeStr = textoFechaLocal(new Date(Date.now() - (dias - 1) * 86_400_000));
    return sorted.filter((r) => textoFechaLocal(new Date(r.fechaISO)) >= desdeStr);
  }, [registros, rango, fechaDesde, fechaHasta]);

  const hoyKey = textoFechaLocal(new Date());

  const registrosHoy = useMemo(() => {
    return [...registros]
      .filter((r) => textoFechaLocal(new Date(r.fechaISO)) === hoyKey)
      .sort((a, b) => new Date(a.fechaISO).getTime() - new Date(b.fechaISO).getTime());
  }, [registros, hoyKey]);

  const balanceHoy = useMemo(
    () => calcularBalanceFlujos(registros, registrosHoy),
    [registros, registrosHoy]
  );

  const ultimoDiaInfo = useMemo(() => {
    if (registrosHoy.length > 0 || registros.length === 0) return null;
    const ordenados = [...registros].sort(
      (a, b) => new Date(a.fechaISO).getTime() - new Date(b.fechaISO).getTime()
    );
    const diaUltimo = textoFechaLocal(new Date(ordenados[ordenados.length - 1].fechaISO));
    const regsUltimo = ordenados.filter(
      (r) => textoFechaLocal(new Date(r.fechaISO)) === diaUltimo
    );
    const calc = calcularBalanceFlujos(registros, regsUltimo);
    return {
      diaKey: diaUltimo,
      fechaLabel: formatearFechaCorta(regsUltimo[0].fechaISO),
      resumen: calc.resumen,
    };
  }, [registros, registrosHoy]);

  const irADiaEspecifico = (diaKey: string) => {
    setFechaDesde(diaKey);
    setFechaHasta(diaKey);
    setRango('personalizado');
    setAgrupacionBalance('lectura');
  };

  const balanceAgua = useMemo(
    () => calcularBalanceFlujos(registros, registrosFiltrados),
    [registros, registrosFiltrados]
  );

  const datosFlujosTotalizadores = balanceAgua.porLectura;
  const datosBalanceDiario = balanceAgua.porDia;
  const resumenFlujos = balanceAgua.resumen;

  const modoBalanceEfectivo: 'dia' | 'lectura' | 'acumulado' =
    agrupacionBalance === 'auto'
      ? esUnSoloDia || datosBalanceDiario.length <= 1
        ? 'lectura'
        : 'dia'
      : agrupacionBalance;

  const serieBalanceActiva = useMemo(() => {
    if (modoBalanceEfectivo === 'dia') {
      return datosBalanceDiario.map((d) => ({
        etiqueta: d.etiqueta,
        tratada: d.tratada,
        consumida: d.consumida,
        balance: d.balance,
        relacionPct: d.relacionPct,
      }));
    }
    if (modoBalanceEfectivo === 'acumulado') {
      return datosFlujosTotalizadores
        .filter((d) => d.deltaSalida !== null || d.deltaConsumo !== null)
        .map((d) => ({
          etiqueta: esUnSoloDia ? d.hora : d.etiqueta,
          tratada: d.tratadaAcumulada,
          consumida: d.consumidaAcumulada,
          balance: Number((d.tratadaAcumulada - d.consumidaAcumulada).toFixed(2)),
          relacionPct:
            d.tratadaAcumulada > 0
              ? Number(((d.consumidaAcumulada / d.tratadaAcumulada) * 100).toFixed(1))
              : null,
        }));
    }
    return datosFlujosTotalizadores
      .filter((d) => d.deltaSalida !== null || d.deltaConsumo !== null)
      .map((d) => ({
        etiqueta: esUnSoloDia ? d.hora : d.etiqueta,
        tratada: d.deltaSalida ?? 0,
        consumida: d.deltaConsumo ?? 0,
        balance: d.balance ?? 0,
        relacionPct: d.relacionPct,
      }));
  }, [modoBalanceEfectivo, datosBalanceDiario, datosFlujosTotalizadores, esUnSoloDia]);

  const datosResumenTotales = useMemo(() => {
    return [
      { name: 'Tratada PTAP', valor: resumenFlujos.prodTotal, color: COLOR_VERDE },
      { name: 'Consumo Planta', valor: resumenFlujos.consTotal, color: COLOR_LINEA },
      {
        name: resumenFlujos.balanceTotal >= 0 ? 'Superávit (Reserva)' : 'Déficit',
        valor: Math.abs(resumenFlujos.balanceTotal),
        color: resumenFlujos.balanceTotal >= 0 ? '#0284C7' : COLOR_ROJO,
      },
    ];
  }, [resumenFlujos]);

  const kpis = useMemo(() => {
    const stats = calcularCumplimiento(registrosFiltrados);
    const alertasActivas = alertas.filter((a) => a.estado === 'activa').length;
    return {
      ...stats,
      prod: resumenFlujos.prodTotal,
      cons: resumenFlujos.consTotal,
      alertasActivas,
    };
  }, [registrosFiltrados, alertas, resumenFlujos]);

  const datosDistribucion = useMemo(() => {
    return [
      { name: 'Dentro de norma', value: kpis.dentroNorma, color: COLOR_VERDE },
      { name: 'Precaución', value: kpis.precaucion, color: COLOR_AMBAR },
      { name: 'Fuera de norma', value: kpis.fueraNorma, color: COLOR_ROJO },
    ].filter((d) => d.value > 0);
  }, [kpis]);

  const datosPorPunto = useMemo(() => {
    return PUNTOS_MUESTREO.map((p) => {
      let cumple = 0;
      let precaucion = 0;
      let fuera = 0;
      registrosFiltrados.forEach((r) => {
        CAMPOS_PUNTOS.filter((c) => c.punto === p.clave && c.tipo).forEach((c) => {
          const ev = evaluarCampo(c, r[c.id]);
          if (!ev) return;
          if (ev.clase === 'verde') cumple += 1;
          else if (ev.clase === 'ambar') precaucion += 1;
          else fuera += 1;
        });
      });
      return {
        punto: p.etiquetaCorta,
        Cumple: cumple,
        Precaución: precaucion,
        'Fuera de norma': fuera,
      };
    });
  }, [registrosFiltrados]);

  const datosTendencia = useMemo(() => {
    if (!campoActivo) return [];
    return registrosFiltrados
      .map((r) => {
        const raw = r[campoActivo.id];
        if (raw === undefined || raw === null || raw === '') return null;
        const val = parseFloat(String(raw));
        if (Number.isNaN(val)) return null;
        return {
          etiqueta: `${formatearFechaCorta(r.fechaISO)} ${formatearHora(r.fechaISO)}`,
          valor: val,
          responsable: r.responsable_turno || '—',
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [registrosFiltrados, campoActivo]);

  const limites = campoActivo ? obtenerValorLimiteNumerico(campoActivo) : {};

  const accionesFrecuentes = useMemo(() => {
    const mapa = new Map<string, number>();
    registrosFiltrados.forEach((r) => {
      (r.acciones_correctivas ?? []).forEach((ac) => {
        if (ac.accionesEtiquetas.length > 0) {
          ac.accionesEtiquetas.forEach((et) => {
            mapa.set(et, (mapa.get(et) ?? 0) + 1);
          });
        } else if (ac.notaAdicional?.trim()) {
          const texto = ac.notaAdicional.trim();
          mapa.set(texto, (mapa.get(texto) ?? 0) + 1);
        }
      });
    });
    return [...mapa.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [registrosFiltrados]);

  if (!sincronizacionLista && registros.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white px-6 py-16 text-center">
        <BarChart3 className="mx-auto h-10 w-10 text-slate-300" />
        <h2 className="mt-4 text-base font-semibold text-slate-900">
          Sincronizando con Firebase (operacion-ptap)...
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
          Cargando el historial operativo y las alertas en tiempo real.
        </p>
      </div>
    );
  }

  if (registros.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white px-6 py-16 text-center">
        <BarChart3 className="mx-auto h-10 w-10 text-slate-400" />
        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          Sin registros en el período
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
          Registre una nueva medición en la bitácora para comenzar a visualizar las tendencias de cumplimiento y alertas.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onIrARegistrar}
            className="inline-flex items-center gap-2 rounded-lg bg-[#C8102E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#A50D25] whitespace-nowrap shrink-0"
          >
            <ClipboardPlus className="h-4 w-4" />
            Registrar primera lectura
          </button>
        </div>
      </div>
    );
  }

  const maxBarraHoy = Math.max(balanceHoy.resumen.prodTotal, balanceHoy.resumen.consTotal, 1);
  const pctBarraTratadaHoy = (balanceHoy.resumen.prodTotal / maxBarraHoy) * 100;
  const pctBarraConsumoHoy = (balanceHoy.resumen.consTotal / maxBarraHoy) * 100;

  return (
    <div className="space-y-6">
      {/* Tarjeta destacada: Acumulado de hoy en lo que va del día */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              En lo que va de hoy ({hoyKey})
            </h2>
            <p className="text-xs text-slate-500">
              {registrosHoy.length > 0
                ? `Calculado con ${registrosHoy.length} ${registrosHoy.length === 1 ? 'registro subido' : 'registros subidos'} hoy${balanceHoy.resumen.ultimaHora ? ` · última lectura: ${balanceHoy.resumen.ultimaHora}` : ''}`
                : 'Aún no se han subido registros el día de hoy.'}
            </p>
          </div>
          {registrosHoy.length > 0 ? (
            <button
              type="button"
              onClick={() => irADiaEspecifico(hoyKey)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Ver gráficas de hoy
            </button>
          ) : ultimoDiaInfo ? (
            <button
              type="button"
              onClick={() => irADiaEspecifico(ultimoDiaInfo.diaKey)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Ver último día ({ultimoDiaInfo.fechaLabel})
            </button>
          ) : null}
        </div>

        {registrosHoy.length === 0 ? (
          <div className="px-5 py-4 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-3">
            <span>
              {ultimoDiaInfo
                ? `Último día con datos cargados (${ultimoDiaInfo.diaKey}): ${ultimoDiaInfo.resumen.prodTotal.toLocaleString('es-CO', { maximumFractionDigits: 1 })} m³ tratados · ${ultimoDiaInfo.resumen.consTotal.toLocaleString('es-CO', { maximumFractionDigits: 1 })} m³ consumidos (${ultimoDiaInfo.resumen.lecturasCount} lecturas).`
                : 'Suba el primer registro del día para calcular el agua tratada y consumida.'}
            </span>
          </div>
        ) : !balanceHoy.resumen.hayDeltas ? (
          <div className="px-5 py-4 space-y-1 text-xs text-slate-600">
            <div className="font-medium text-slate-800">
              Lectura inicial de totalizadores hoy:
              {balanceHoy.resumen.ultimoTotSal !== null && (
                <span className="ml-2 font-mono tabular-nums">
                  Salida: {balanceHoy.resumen.ultimoTotSal.toLocaleString('es-CO')} m³
                </span>
              )}
              {balanceHoy.resumen.ultimoTotCons !== null && (
                <span className="ml-3 font-mono tabular-nums">
                  Consumo: {balanceHoy.resumen.ultimoTotCons.toLocaleString('es-CO')} m³
                </span>
              )}
            </div>
            <p className="text-slate-500">
              Se necesita una segunda lectura de totalizador (o un registro previo del día anterior) para calcular los m³ tratados y consumidos de hoy.
            </p>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div>
                <div className="text-xs font-medium text-slate-500">Tratada hoy (PTAP)</div>
                <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {balanceHoy.resumen.prodTotal.toLocaleString('es-CO', { maximumFractionDigits: 1 })}{' '}
                  <span className="text-xs font-normal text-slate-500">m³</span>
                </div>
                {(balanceHoy.resumen.basePrevTotSal ?? balanceHoy.resumen.primerTotSal) !== null &&
                  balanceHoy.resumen.ultimoTotSal !== null && (
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                      {(balanceHoy.resumen.basePrevTotSal ?? balanceHoy.resumen.primerTotSal)!.toLocaleString('es-CO')} → {balanceHoy.resumen.ultimoTotSal.toLocaleString('es-CO')} m³
                    </div>
                  )}
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500">Consumida hoy (planta)</div>
                <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {balanceHoy.resumen.consTotal.toLocaleString('es-CO', { maximumFractionDigits: 1 })}{' '}
                  <span className="text-xs font-normal text-slate-500">m³</span>
                </div>
                {(balanceHoy.resumen.basePrevTotCons ?? balanceHoy.resumen.primerTotCons) !== null &&
                  balanceHoy.resumen.ultimoTotCons !== null && (
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                      {(balanceHoy.resumen.basePrevTotCons ?? balanceHoy.resumen.primerTotCons)!.toLocaleString('es-CO')} → {balanceHoy.resumen.ultimoTotCons.toLocaleString('es-CO')} m³
                    </div>
                  )}
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500">Balance de hoy (T − C)</div>
                <div
                  className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                    balanceHoy.resumen.balanceTotal >= 0 ? 'text-sky-700' : 'text-red-700'
                  }`}
                >
                  {balanceHoy.resumen.balanceTotal >= 0 ? '+' : ''}
                  {balanceHoy.resumen.balanceTotal.toLocaleString('es-CO', { maximumFractionDigits: 1 })}{' '}
                  <span className="text-xs font-normal text-slate-500">m³</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {balanceHoy.resumen.balanceTotal > 0
                    ? 'A favor en reserva'
                    : balanceHoy.resumen.balanceTotal < 0
                    ? 'Consumo excede lo tratado'
                    : 'Equilibrio exacto'}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500">Relación de hoy</div>
                <div
                  className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                    balanceHoy.resumen.relacionGlobalPct === null
                      ? 'text-slate-400'
                      : balanceHoy.resumen.relacionGlobalPct <= 100
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {balanceHoy.resumen.relacionGlobalPct !== null
                    ? `${balanceHoy.resumen.relacionGlobalPct.toFixed(1)}%`
                    : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {balanceHoy.resumen.razonTexto || 'Consumo / Tratada'}
                </div>
              </div>
            </div>

            {/* Barras comparativas rápidas */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-3 text-xs">
                <span className="w-24 shrink-0 text-slate-600 font-medium">Tratada PTAP</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, pctBarraTratadaHoy))}%` }}
                  />
                </div>
                <span className="w-20 shrink-0 text-right font-mono font-semibold text-slate-800 tabular-nums">
                  {balanceHoy.resumen.prodTotal.toLocaleString('es-CO', { maximumFractionDigits: 1 })} m³
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="w-24 shrink-0 text-slate-600 font-medium">Consumo planta</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-slate-900 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, pctBarraConsumoHoy))}%` }}
                  />
                </div>
                <span className="w-20 shrink-0 text-right font-mono font-semibold text-slate-800 tabular-nums">
                  {balanceHoy.resumen.consTotal.toLocaleString('es-CO', { maximumFractionDigits: 1 })} m³
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Barra de rango de tiempo */}
      <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Mostrando{' '}
            <strong className="font-mono text-slate-800 tabular-nums">
              {registrosFiltrados.length}
            </strong>{' '}
            registros operativos
            {(fechaDesde || fechaHasta) && (
              <span className="ml-1.5 font-mono text-slate-600 tabular-nums">
                ({fechaDesde || 'inicio'} → {fechaHasta || 'hoy'})
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {([
              ['1', 'Hoy'],
              ['7', '7 días'],
              ['14', '14 días'],
              ['30', '30 días'],
              ['todo', 'Todo'],
            ] as const).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => aplicarRangoRapido(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  rango === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-3">
          <div>
            <label
              htmlFor="dash-fecha-desde"
              className="mb-1 block text-[11px] font-semibold text-slate-600"
            >
              Desde
            </label>
            <input
              id="dash-fecha-desde"
              type="date"
              value={fechaDesde}
              max={fechaHasta || undefined}
              onChange={(e) => {
                setFechaDesde(e.target.value);
                setRango('personalizado');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-[#C8102E] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="dash-fecha-hasta"
              className="mb-1 block text-[11px] font-semibold text-slate-600"
            >
              Hasta
            </label>
            <input
              id="dash-fecha-hasta"
              type="date"
              value={fechaHasta}
              min={fechaDesde || undefined}
              onChange={(e) => {
                setFechaHasta(e.target.value);
                setRango('personalizado');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-[#C8102E] focus:outline-none"
            />
          </div>
          {(fechaDesde || fechaHasta) && (
            <button
              type="button"
              onClick={() => aplicarRangoRapido('todo')}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              Ver todo
            </button>
          )}
          {esUnSoloDia ? (
            <span className="pb-1.5 text-xs font-medium text-[#C8102E]">
              Vista de un solo día ({fechaDesde})
            </span>
          ) : rango === 'personalizado' ? (
            <span className="pb-1.5 text-xs font-medium text-[#C8102E]">
              Rango personalizado activo
            </span>
          ) : null}
        </div>
      </div>

      {/* Franja KPI */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 lg:grid-cols-4">
        <div className="bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Cumplimiento operacional</div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              kpis.porcentaje >= 95
                ? 'text-emerald-700'
                : kpis.porcentaje >= 85
                ? 'text-amber-700'
                : 'text-red-700'
            }`}
          >
            {kpis.porcentaje.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {kpis.dentroNorma} / {kpis.evaluacionesTotales} mediciones conformes
          </div>
        </div>

        <div className="bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Evaluaciones fuera de norma</div>
          <div className="mt-1 font-mono text-2xl font-bold text-red-700 tabular-nums">
            {kpis.fueraNorma}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {kpis.precaucion} en precaución
          </div>
        </div>

        <button
          type="button"
          onClick={onIrAAlertas}
          className="bg-white px-5 py-4 text-left hover:bg-slate-50 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">Alertas activas de supervisión</div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              kpis.alertasActivas > 0 ? 'text-[#C8102E]' : 'text-emerald-700'
            }`}
          >
            {kpis.alertasActivas}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {kpis.alertasActivas > 0 ? 'Clic para gestionar alertas' : 'Sin alertas pendientes'}
          </div>
        </button>

        <div className="bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Agua tratada / Consumo</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.prod.toFixed(0)} <span className="text-sm font-normal text-slate-500">m³</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Consumo: {kpis.cons.toFixed(0)} m³
          </div>
        </div>
      </div>

      {/* Gráfico principal de tendencia */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Tendencia de cumplimiento por parámetro
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {campoActivo
                ? `${MAPA_PUNTOS[campoActivo.punto || '']?.etiqueta || ''} · ${campoActivo.labelCorto || campoActivo.label}`
                : 'Seleccione un parámetro'}
              {limites.max !== undefined ? ` · Límite máximo: ${limites.max}` : ''}
              {limites.min !== undefined ? ` · Límite mínimo: ${limites.min}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={puntoTendencia}
              onChange={(e) => {
                const nuevo = e.target.value;
                setPuntoTendencia(nuevo);
                const primero = CAMPOS_PUNTOS.find((c) => c.punto === nuevo && c.tipo);
                if (primero) setParametroTendencia(primero.id);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#C8102E] focus:outline-none"
            >
              {PUNTOS_MUESTREO.map((p) => (
                <option key={p.clave} value={p.clave}>
                  {p.etiquetaCorta}
                </option>
              ))}
            </select>
            <select
              value={campoActivo?.id || ''}
              onChange={(e) => setParametroTendencia(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#C8102E] focus:outline-none"
            >
              {camposTendenciaDelPunto.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.labelCorto || c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {datosTendencia.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-400">
            No hay datos registrados para este parámetro en el período seleccionado.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={datosTendencia} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="etiqueta"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                {limites.max !== undefined && (
                  <ReferenceLine
                    y={limites.max}
                    stroke={COLOR_ROJO}
                    strokeDasharray="5 5"
                    label={{
                      value: `Máx ${limites.max}`,
                      position: 'insideTopRight',
                      fill: COLOR_ROJO,
                      fontSize: 11,
                    }}
                  />
                )}
                {limites.min !== undefined && (
                  <ReferenceLine
                    y={limites.min}
                    stroke={COLOR_AMBAR}
                    strokeDasharray="5 5"
                    label={{
                      value: `Mín ${limites.min}`,
                      position: 'insideBottomRight',
                      fill: COLOR_AMBAR,
                      fontSize: 11,
                    }}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="valor"
                  name={campoActivo?.labelCorto || 'Valor'}
                  stroke={COLOR_LINEA}
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#C8102E' }}
                  activeDot={{ r: 5, fill: '#C8102E' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Balance y relación: Agua tratada PTAP vs Consumida en planta */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Balance y relación: agua tratada vs. consumida
            </h2>
            <p className="text-xs text-slate-500">
              {esUnSoloDia
                ? `Comparativo y proporción del día ${fechaDesde} (m³ producidos en PTAP frente a m³ consumidos en planta).`
                : 'Comparativo y proporción para el rango de días seleccionado (use Desde / Hasta o "Hoy" para ver un solo día).'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {([
              ['auto', 'Automático'],
              ['dia', 'Por día'],
              ['lectura', 'Por lectura'],
              ['acumulado', 'Acumulado'],
            ] as const).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setAgrupacionBalance(val)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  agrupacionBalance === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Resumen numérico de balance y relación */}
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 lg:grid-cols-4">
          <div className="bg-white px-4 py-3.5">
            <div className="text-xs font-medium text-slate-500">Agua tratada (PTAP)</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
              {resumenFlujos.prodTotal.toLocaleString('es-CO', { maximumFractionDigits: 1 })}{' '}
              <span className="text-xs font-normal text-slate-500">m³</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {resumenFlujos.diasConDatos > 1 && resumenFlujos.promTratadaDiaria !== null
                ? `Prom. ${resumenFlujos.promTratadaDiaria.toLocaleString('es-CO')} m³/día`
                : 'Total del período'}
            </div>
          </div>

          <div className="bg-white px-4 py-3.5">
            <div className="text-xs font-medium text-slate-500">Agua consumida (planta)</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {resumenFlujos.consTotal.toLocaleString('es-CO', { maximumFractionDigits: 1 })}{' '}
              <span className="text-xs font-normal text-slate-500">m³</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {resumenFlujos.diasConDatos > 1 && resumenFlujos.promConsumoDiario !== null
                ? `Prom. ${resumenFlujos.promConsumoDiario.toLocaleString('es-CO')} m³/día`
                : 'Total del período'}
            </div>
          </div>

          <div className="bg-white px-4 py-3.5">
            <div className="text-xs font-medium text-slate-500">Balance neto (T − C)</div>
            <div
              className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                resumenFlujos.balanceTotal >= 0 ? 'text-sky-700' : 'text-red-700'
              }`}
            >
              {resumenFlujos.balanceTotal >= 0 ? '+' : ''}
              {resumenFlujos.balanceTotal.toLocaleString('es-CO', { maximumFractionDigits: 1 })}{' '}
              <span className="text-xs font-normal text-slate-500">m³</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {resumenFlujos.balanceTotal > 0
                ? 'Reserva / producción excedente'
                : resumenFlujos.balanceTotal < 0
                ? 'Consumo superior a producción'
                : 'Equilibrio exacto'}
            </div>
          </div>

          <div className="bg-white px-4 py-3.5">
            <div className="text-xs font-medium text-slate-500">Relación consumo / tratada</div>
            <div
              className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                resumenFlujos.relacionGlobalPct === null
                  ? 'text-slate-400'
                  : resumenFlujos.relacionGlobalPct <= 100
                  ? 'text-emerald-700'
                  : 'text-red-700'
              }`}
            >
              {resumenFlujos.relacionGlobalPct !== null
                ? `${resumenFlujos.relacionGlobalPct.toFixed(1)}%`
                : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {resumenFlujos.razonTexto || 'Sin base de agua tratada'}
            </div>
          </div>
        </div>

        {/* Gráficas de comparativo y relación */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Comparativo Tratada vs Consumida */}
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Agua tratada vs. consumida (
                  {modoBalanceEfectivo === 'dia'
                    ? 'por día'
                    : modoBalanceEfectivo === 'acumulado'
                    ? 'acumulado progresivo'
                    : 'por lectura'}
                  )
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {modoBalanceEfectivo === 'dia'
                    ? `${datosBalanceDiario.length} día(s) con datos de totalizadores`
                    : modoBalanceEfectivo === 'acumulado'
                    ? `Avance acumulado en las ${serieBalanceActiva.length} lectura(s) del período`
                    : `${serieBalanceActiva.length} lectura(s) con cálculo de volumen`}
                </p>
              </div>
              <span className="font-mono text-xs text-slate-400">m³</span>
            </div>

            {serieBalanceActiva.length === 0 ? (
              <div className="flex h-64 items-center justify-center px-4 text-center text-xs text-slate-400">
                Se requieren lecturas de totalizador (salida o consumo) para graficar el balance de agua en este período.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={serieBalanceActiva}
                    margin={{ top: 10, right: 12, left: -8, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="etiqueta"
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      tickLine={false}
                      minTickGap={20}
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, name: unknown) => [
                        `${Number(val ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 2 })} m³`,
                        String(name ?? ''),
                      ]}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="tratada"
                      name="Agua tratada PTAP (m³)"
                      fill={COLOR_VERDE}
                      radius={[3, 3, 0, 0]}
                    />
                    <Bar
                      dataKey="consumida"
                      name="Agua consumida planta (m³)"
                      fill={COLOR_LINEA}
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Gráfica de Relación % o Totales del período */}
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {vistaRelacion === 'serie'
                    ? `Relación consumo / tratada (${modoBalanceEfectivo === 'dia' ? 'por día' : 'por lectura'})`
                    : 'Resumen total del período seleccionado'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {vistaRelacion === 'serie'
                    ? '100% indica consumo igual a producción; >100% indica consumo mayor.'
                    : 'Comparación acumulada de m³ tratados, consumidos y balance neto.'}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setVistaRelacion('serie')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    vistaRelacion === 'serie'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Relación %
                </button>
                <button
                  type="button"
                  onClick={() => setVistaRelacion('resumen')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    vistaRelacion === 'resumen'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Totales m³
                </button>
              </div>
            </div>

            {!resumenFlujos.hayDeltas ? (
              <div className="flex h-64 items-center justify-center px-4 text-center text-xs text-slate-400">
                Sin datos suficientes de totalizadores para calcular la relación consumo / producción.
              </div>
            ) : vistaRelacion === 'serie' ? (
              serieBalanceActiva.filter((d) => d.relacionPct !== null).length === 0 ? (
                <div className="flex h-64 items-center justify-center px-4 text-center text-xs text-slate-400">
                  Se requieren valores de agua tratada mayores a 0 m³ para calcular el porcentaje de relación.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={serieBalanceActiva.filter((d) => d.relacionPct !== null)}
                      margin={{ top: 10, right: 16, left: -10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="etiqueta"
                        tick={{ fontSize: 10, fill: '#64748B' }}
                        tickLine={false}
                        minTickGap={20}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: '#64748B' }}
                        tickLine={false}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                        formatter={(val: unknown) => [`${Number(val ?? 0).toFixed(1)}%`, 'Consumo / Tratada']}
                      />
                      <ReferenceLine
                        y={100}
                        stroke={COLOR_ROJO}
                        strokeDasharray="4 4"
                        label={{
                          value: '100%',
                          position: 'insideTopRight',
                          fill: COLOR_ROJO,
                          fontSize: 10,
                        }}
                      />
                      <Bar dataKey="relacionPct" name="Relación (%)" radius={[3, 3, 0, 0]}>
                        {serieBalanceActiva
                          .filter((d) => d.relacionPct !== null)
                          .map((entry, idx) => (
                            <Cell
                              key={`${entry.etiqueta}_${idx}`}
                              fill={(entry.relacionPct ?? 0) <= 100 ? COLOR_VERDE : COLOR_ROJO}
                            />
                          ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={datosResumenTotales}
                    margin={{ top: 10, right: 16, left: -4, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown) => [
                        `${Number(val ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 2 })} m³`,
                        'Volumen',
                      ]}
                    />
                    <Bar dataKey="valor" name="Volumen (m³)" radius={[4, 4, 0, 0]}>
                      {datosResumenTotales.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Caudales instantáneos y totalizadores acumulados */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Caudales y totalizadores acumulados
            </h2>
            <p className="text-xs text-slate-500">
              Seguimiento de caudales instantáneos (L/s) y lectura acumulada de medidores (m³).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono tabular-nums">
            {resumenFlujos.ultimoTotSal !== null && (
              <span>
                Últ. Salida:{' '}
                <strong className="text-slate-900">
                  {resumenFlujos.ultimoTotSal.toLocaleString('es-CO')} m³
                </strong>
              </span>
            )}
            {resumenFlujos.ultimoTotCons !== null && (
              <span>
                Últ. Consumo:{' '}
                <strong className="text-slate-900">
                  {resumenFlujos.ultimoTotCons.toLocaleString('es-CO')} m³
                </strong>
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Gráfico de Caudales */}
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Caudales: Bocatoma vs Salida PTAP
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {resumenFlujos.promBoc !== null
                    ? `Prom. bocatoma: ${resumenFlujos.promBoc.toFixed(2)} L/s`
                    : 'Sin prom. bocatoma'}
                  {' · '}
                  {resumenFlujos.promSal !== null
                    ? `Prom. salida: ${resumenFlujos.promSal.toFixed(2)} L/s`
                    : 'Sin prom. salida'}
                </p>
              </div>
              <span className="font-mono text-xs text-slate-400">L/s</span>
            </div>

            {!resumenFlujos.hayCaudales ? (
              <div className="flex h-64 items-center justify-center text-xs text-slate-400">
                No hay lecturas de caudal en este período.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={datosFlujosTotalizadores}
                    margin={{ top: 10, right: 16, left: -12, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="etiqueta"
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      tickLine={false}
                      minTickGap={26}
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="caudalBocatoma"
                      name="Caudal Bocatoma (L/s)"
                      stroke={COLOR_LINEA}
                      strokeWidth={2}
                      connectNulls
                      dot={{ r: 2.5, fill: COLOR_LINEA }}
                    />
                    <Line
                      type="monotone"
                      dataKey="caudalSalida"
                      name="Caudal Salida PTAP (L/s)"
                      stroke="#C8102E"
                      strokeWidth={2}
                      connectNulls
                      dot={{ r: 2.5, fill: '#C8102E' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Gráfico de Totalizadores acumulados */}
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Totalizadores acumulados
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Lecturas acumuladas de medidores de salida PTAP y consumo (m³).
                </p>
              </div>
              <span className="font-mono text-xs text-slate-400">m³</span>
            </div>

            {!resumenFlujos.hayTotalizadores ? (
              <div className="flex h-64 items-center justify-center text-xs text-slate-400">
                No hay lecturas de totalizadores en este período.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={datosFlujosTotalizadores}
                    margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="etiqueta"
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      tickLine={false}
                      minTickGap={26}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      tickLine={false}
                      domain={['auto', 'auto']}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="totalizadorSalida"
                      name="Totalizador Salida (m³)"
                      stroke={COLOR_VERDE}
                      strokeWidth={2}
                      connectNulls
                      dot={{ r: 2.5, fill: COLOR_VERDE }}
                    />
                    <Line
                      type="monotone"
                      dataKey="totalizadorConsumo"
                      name="Totalizador Consumo (m³)"
                      stroke={COLOR_LINEA}
                      strokeWidth={2}
                      connectNulls
                      dot={{ r: 2.5, fill: COLOR_LINEA }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Fila de 2 gráficos */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Cumplimiento por punto de muestreo
          </h2>
          <p className="mt-0.5 mb-4 text-xs text-slate-500">
            Comparativo de mediciones conformes, precaución y fuera de norma.
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={datosPorPunto} margin={{ top: 5, right: 12, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="punto" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Cumple" stackId="a" fill={COLOR_VERDE} />
                <Bar dataKey="Precaución" stackId="a" fill={COLOR_AMBAR} />
                <Bar dataKey="Fuera de norma" stackId="a" fill={COLOR_ROJO} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Distribución global</h2>
          <p className="mt-0.5 mb-2 text-xs text-slate-500">
            Total evaluado: <span className="font-mono tabular-nums">{kpis.evaluacionesTotales}</span>
          </p>
          {datosDistribucion.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              Sin mediciones evaluables
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={datosDistribucion}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    {datosDistribucion.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Acciones correctivas más aplicadas */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Acciones correctivas aplicadas con mayor frecuencia
          </h2>
        </div>
        {accionesFrecuentes.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No se registraron acciones correctivas en el período seleccionado.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {accionesFrecuentes.map(([accion, total]) => (
              <div key={accion} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                <span className="text-slate-800">{accion}</span>
                <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums shrink-0">
                  {total} {total === 1 ? 'vez' : 'veces'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
