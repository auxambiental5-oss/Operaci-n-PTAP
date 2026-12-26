import { useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  CAMPOS_PUNTOS,
  MAPA_PUNTOS,
  PROTOCOLO_REFERENCIA,
  calcularCumplimiento,
  formatearFechaCorta,
  formatearHora,
  obtenerValorLimiteNumerico,
  textoFechaLocal,
} from '../ptap/constants';
import { calcularBalanceFlujos } from '../ptap/flujos';
import {
  capturarSvgComoPng,
  exportarRegistrosACSV,
  exportarRegistrosAExcel,
} from '../ptap/excelExport';
import type { AlertaSupervisor, MantenimientoItem, RegistroPTAP } from '../ptap/types';

interface ExportStudioViewProps {
  registros: RegistroPTAP[];
  alertas: AlertaSupervisor[];
  mantenimientos: MantenimientoItem[];
  onNotificar: (msg: string) => void;
}

const PARAMETROS_FLUJOS_DEF = [
  { id: 'flujo_balance_diario', label: 'Balance diario: Tratada vs Consumo (m³)' },
  { id: 'flujo_relacion_pct', label: 'Relación Consumo / Tratada (%)' },
  { id: 'flujo_caudales_comp', label: 'Caudales Bocatoma vs Salida (L/s)' },
  { id: 'flujo_caudal_bocatoma', label: 'Caudal desde Bocatoma (L/s)' },
  { id: 'flujo_caudal_salida', label: 'Caudal Salida PTAP (L/s)' },
  { id: 'flujo_deltas_comp', label: 'Volúmenes Δ por lectura (m³)' },
  { id: 'flujo_totalizador_salida', label: 'Totalizador Salida PTAP (m³)' },
  { id: 'flujo_totalizador_consumo', label: 'Totalizador Consumo Planta (m³)' },
] as const;

const PARAMETROS_FLUJOS_IDS = PARAMETROS_FLUJOS_DEF.map((f) => f.id);

const PARAMETROS_INICIALES = [
  'flujo_balance_diario',
  'flujo_relacion_pct',
  'salida_ptap_turb',
  'tanque1_turb',
  'tanque1_cloro',
  'red_distribucion_cloro',
  'flujo_caudales_comp',
];

export function ExportStudioView({
  registros,
  alertas,
  mantenimientos,
  onNotificar,
}: ExportStudioViewProps) {
  const hoy = useMemo(() => new Date(), []);
  const hace14 = useMemo(() => new Date(Date.now() - 13 * 86_400_000), []);

  const [fechaDesde, setFechaDesde] = useState(textoFechaLocal(hace14));
  const [fechaHasta, setFechaHasta] = useState(textoFechaLocal(hoy));
  const [parametrosSel, setParametrosSel] = useState<string[]>(PARAMETROS_INICIALES);
  const [exportando, setExportando] = useState(false);

  const chartsContainerRef = useRef<HTMLDivElement | null>(null);

  const aplicarRangoRapido = (dias: number | 'todo') => {
    if (dias === 'todo') {
      setFechaDesde('');
      setFechaHasta('');
      return;
    }
    const fin = new Date();
    const ini = new Date(Date.now() - (dias - 1) * 86_400_000);
    setFechaDesde(textoFechaLocal(ini));
    setFechaHasta(textoFechaLocal(fin));
  };

  const toggleParametro = (id: string) => {
    setParametrosSel((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const registrosEnRango = useMemo(() => {
    return [...registros]
      .sort((a, b) => new Date(a.fechaISO).getTime() - new Date(b.fechaISO).getTime())
      .filter((r) => {
        const dia = textoFechaLocal(new Date(r.fechaISO));
        if (fechaDesde && dia < fechaDesde) return false;
        if (fechaHasta && dia > fechaHasta) return false;
        return true;
      });
  }, [registros, fechaDesde, fechaHasta]);

  const alertasEnRango = useMemo(() => {
    return alertas.filter((a) => {
      const dia = textoFechaLocal(new Date(a.fechaISO));
      if (fechaDesde && dia < fechaDesde) return false;
      if (fechaHasta && dia > fechaHasta) return false;
      return true;
    });
  }, [alertas, fechaDesde, fechaHasta]);

  const statsRango = useMemo(() => calcularCumplimiento(registrosEnRango), [registrosEnRango]);

  const camposSeleccionados = useMemo(
    () => CAMPOS_PUNTOS.filter((c) => parametrosSel.includes(c.id)),
    [parametrosSel]
  );

  const flujosSeleccionados = useMemo(
    () => PARAMETROS_FLUJOS_DEF.filter((f) => parametrosSel.includes(f.id)),
    [parametrosSel]
  );

  const balanceFlujos = useMemo(
    () => calcularBalanceFlujos(registros, registrosEnRango),
    [registros, registrosEnRango]
  );

  const datosFlujosRango = balanceFlujos.porLectura;
  const datosBalanceDiario = balanceFlujos.porDia;
  const resumenBalance = balanceFlujos.resumen;

  const rangoTexto =
    fechaDesde || fechaHasta
      ? `${fechaDesde || 'Inicio'} al ${fechaHasta || 'Hoy'}`
      : 'Todos los registros históricos';

  const handleExportarExcelConGraficos = async () => {
    if (registrosEnRango.length === 0 && mantenimientos.length === 0) {
      onNotificar('No hay registros dentro del rango de días seleccionado.');
      return;
    }
    setExportando(true);
    try {
      const graficos = [];
      if (chartsContainerRef.current) {
        const wrappers = chartsContainerRef.current.querySelectorAll('[data-chart-title]');
        for (const wrap of Array.from(wrappers)) {
          const svg = wrap.querySelector('svg.recharts-surface') as SVGSVGElement | null;
          const titulo = wrap.getAttribute('data-chart-title') || 'Gráfico PTAP';
          if (svg) {
            const img = await capturarSvgComoPng(svg, titulo);
            if (img) graficos.push(img);
          }
        }
      }

      await exportarRegistrosAExcel({
        registros: registrosEnRango,
        alertas: alertasEnRango,
        mantenimientos,
        rangoTexto,
        parametrosIncluidos: parametrosSel,
        graficos,
      });

      onNotificar(
        graficos.length > 0
          ? `Excel exportado con ${graficos.length} gráfico(s) incrustado(s).`
          : 'Excel exportado correctamente.'
      );
    } catch (err) {
      console.error(err);
      onNotificar('No se pudo generar el archivo Excel.');
    } finally {
      setExportando(false);
    }
  };

  const handleExportarCSV = () => {
    if (registrosEnRango.length === 0) {
      onNotificar('No hay registros en el rango seleccionado.');
      return;
    }
    exportarRegistrosACSV(registrosEnRango);
    onNotificar('Archivo CSV descargado correctamente.');
  };

  const camposEvaluables = useMemo(
    () => CAMPOS_PUNTOS.filter((c) => Boolean(c.tipo)),
    []
  );

  return (
    <div className="space-y-6">
      {/* Configuración del reporte */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-5 no-print">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Configuración de rango y exportación operativa
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Seleccione el rango de días y los parámetros a graficar. Los gráficos visibles se incrustan automáticamente en el Excel (.xlsx).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportarCSV}
              disabled={registrosEnRango.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={registrosEnRango.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir PDF
            </button>
            <button
              type="button"
              onClick={handleExportarExcelConGraficos}
              disabled={exportando || (registrosEnRango.length === 0 && mantenimientos.length === 0)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8102E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#A50D25] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {exportando ? 'Generando Excel...' : 'Exportar Excel con gráficos'}
            </button>
          </div>
        </div>

        {/* Rango de días */}
        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Fecha inicial</label>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#C8102E] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Fecha final</label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#C8102E] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <div className="mb-1 text-xs font-semibold text-slate-700">Atajos de rango</div>
            <div className="flex flex-wrap gap-1.5">
              {([
                [1, 'Hoy'],
                [7, '7 días'],
                [14, '14 días'],
                [30, '30 días'],
                [60, '60 días'],
                ['todo', 'Todo'],
              ] as const).map(([val, lbl]) => (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => aplicarRangoRapido(val)}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Selector de parámetros */}
        <div className="border-t border-slate-100 pt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Parámetros a graficar y analizar ({parametrosSel.length} seleccionados)
            </span>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setParametrosSel(PARAMETROS_INICIALES)}
                className="font-semibold text-slate-600 hover:text-slate-900"
              >
                Selección clave
              </button>
              <button
                type="button"
                onClick={() =>
                  setParametrosSel((prev) => Array.from(new Set([...prev, ...PARAMETROS_FLUJOS_IDS])))
                }
                className="font-semibold text-slate-600 hover:text-slate-900"
              >
                Agregar flujos y totalizadores
              </button>
              <button
                type="button"
                onClick={() => setParametrosSel([])}
                className="font-semibold text-slate-500 hover:text-slate-800"
              >
                Limpiar
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-semibold text-slate-500">
              Ingreso de agua, flujos y totalizadores
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {PARAMETROS_FLUJOS_DEF.map((f) => {
                const checked = parametrosSel.includes(f.id);
                return (
                  <label
                    key={f.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                      checked
                        ? 'border-[#C8102E] bg-[#FDF2F4] text-slate-900 font-semibold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleParametro(f.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#C8102E] focus:ring-[#C8102E]"
                    />
                    <span className="truncate">{f.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-semibold text-slate-500">
              Calidad de agua (PIP-A-SIG3-02 v07 y Res. 2115)
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {camposEvaluables.map((c) => {
                const checked = parametrosSel.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                      checked
                        ? 'border-[#C8102E] bg-[#FDF2F4] text-slate-900 font-semibold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleParametro(c.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#C8102E] focus:ring-[#C8102E]"
                    />
                    <span className="truncate">{c.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Cabecera visible en impresión */}
      <div className="hidden print:block border-b-2 border-[#C8102E] pb-3 mb-4">
        <h1 className="text-xl font-bold text-slate-900">
          Agroavícola San Marino · Informe Operativo PTAP
        </h1>
        <p className="text-xs text-slate-600">
          {PROTOCOLO_REFERENCIA.codigo} v{PROTOCOLO_REFERENCIA.version} · Período: {rangoTexto} · Registros: {registrosEnRango.length}
        </p>
      </div>

      {/* Resumen del período */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4 print-break-inside-avoid">
        <div className="bg-white px-4 py-3">
          <div className="text-xs text-slate-500">Registros en período</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {registrosEnRango.length}
          </div>
        </div>
        <div className="bg-white px-4 py-3">
          <div className="text-xs text-slate-500">% Cumplimiento</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
            {statsRango.porcentaje.toFixed(1)}%
          </div>
        </div>
        <div className="bg-white px-4 py-3">
          <div className="text-xs text-slate-500">Fuera de norma</div>
          <div className="mt-1 font-mono text-xl font-bold text-red-700 tabular-nums">
            {statsRango.fueraNorma}
          </div>
        </div>
        <div className="bg-white px-4 py-3">
          <div className="text-xs text-slate-500">Alertas del período</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {alertasEnRango.length}
          </div>
        </div>
      </div>

      {/* Gráficos renderizados */}
      {registrosEnRango.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          No hay registros dentro del rango de fechas seleccionado.
        </div>
      ) : camposSeleccionados.length === 0 && flujosSeleccionados.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          Seleccione al menos un parámetro o flujo arriba para generar la vista gráfica.
        </div>
      ) : (
        <div ref={chartsContainerRef} className="grid gap-5 lg:grid-cols-2">
          {flujosSeleccionados.map((f) => {
            const tituloGrafico = `${f.label} (${rangoTexto})`;

            if (f.id === 'flujo_balance_diario') {
              const usarLectura =
                Boolean(fechaDesde && fechaHasta && fechaDesde === fechaHasta) ||
                datosBalanceDiario.length <= 1;
              const serie = usarLectura
                ? datosFlujosRango
                    .filter((d) => d.deltaSalida !== null || d.deltaConsumo !== null)
                    .map((d) => ({
                      etiqueta: fechaDesde && fechaDesde === fechaHasta ? d.hora : d.etiqueta,
                      tratada: d.deltaSalida ?? 0,
                      consumida: d.deltaConsumo ?? 0,
                    }))
                : datosBalanceDiario;

              return (
                <div
                  key={f.id}
                  data-chart-title={tituloGrafico}
                  className="rounded-lg border border-slate-200 bg-white p-4 print-break-inside-avoid"
                >
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{f.label}</h3>
                      <p className="text-[11px] text-slate-500">
                        Tratada: {resumenBalance.prodTotal.toFixed(1)} m³ · Consumida:{' '}
                        {resumenBalance.consTotal.toFixed(1)} m³
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-500">
                      {usarLectura ? 'm³ / lectura' : 'm³ / día'}
                    </span>
                  </div>
                  {serie.length === 0 ? (
                    <div className="flex h-52 items-center justify-center text-xs text-slate-400">
                      Se requieren al menos dos lecturas de totalizador
                    </div>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={serie} margin={{ top: 8, right: 16, left: -8, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                          <XAxis dataKey="etiqueta" tick={{ fontSize: 10, fill: '#64748B' }} minTickGap={20} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} />
                          <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="tratada" name="Tratada PTAP (m³)" fill="#16A34A" radius={[3, 3, 0, 0]} />
                          <Bar dataKey="consumida" name="Consumo Planta (m³)" fill="#0F172A" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              );
            }

            if (f.id === 'flujo_relacion_pct') {
              const usarLectura =
                Boolean(fechaDesde && fechaHasta && fechaDesde === fechaHasta) ||
                datosBalanceDiario.length <= 1;
              const serie = (usarLectura
                ? datosFlujosRango
                    .filter((d) => d.relacionPct !== null)
                    .map((d) => ({
                      etiqueta: fechaDesde && fechaDesde === fechaHasta ? d.hora : d.etiqueta,
                      relacionPct: d.relacionPct,
                    }))
                : datosBalanceDiario.filter((d) => d.relacionPct !== null)
              );

              return (
                <div
                  key={f.id}
                  data-chart-title={tituloGrafico}
                  className="rounded-lg border border-slate-200 bg-white p-4 print-break-inside-avoid"
                >
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{f.label}</h3>
                      <p className="text-[11px] text-slate-500">
                        Global:{' '}
                        {resumenBalance.relacionGlobalPct !== null
                          ? `${resumenBalance.relacionGlobalPct.toFixed(1)}%`
                          : '—'}
                        {resumenBalance.razonTexto ? ` (${resumenBalance.razonTexto})` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-500">%</span>
                  </div>
                  {serie.length === 0 ? (
                    <div className="flex h-52 items-center justify-center text-xs text-slate-400">
                      Se requieren datos de agua tratada &gt; 0 m³
                    </div>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={serie} margin={{ top: 8, right: 16, left: -8, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                          <XAxis dataKey="etiqueta" tick={{ fontSize: 10, fill: '#64748B' }} minTickGap={20} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} tickFormatter={(v) => `${v}%`} />
                          <Tooltip
                            contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                            formatter={(val: unknown) => [`${Number(val ?? 0).toFixed(1)}%`, 'Consumo / Tratada']}
                          />
                          <ReferenceLine y={100} stroke="#DC2626" strokeDasharray="4 4" />
                          <Bar dataKey="relacionPct" name="Consumo / Tratada (%)" radius={[3, 3, 0, 0]}>
                            {serie.map((entry, idx) => (
                              <Cell
                                key={`${entry.etiqueta}_${idx}`}
                                fill={(entry.relacionPct ?? 0) <= 100 ? '#16A34A' : '#DC2626'}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              );
            }

            if (f.id === 'flujo_caudales_comp') {
              const hay = datosFlujosRango.some(
                (d) => d.caudalBocatoma !== null || d.caudalSalida !== null
              );
              return (
                <div
                  key={f.id}
                  data-chart-title={tituloGrafico}
                  className="rounded-lg border border-slate-200 bg-white p-4 print-break-inside-avoid"
                >
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{f.label}</h3>
                    <span className="font-mono text-xs text-slate-500">L/s</span>
                  </div>
                  {!hay ? (
                    <div className="flex h-52 items-center justify-center text-xs text-slate-400">
                      Sin lecturas de caudal en este rango
                    </div>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={datosFlujosRango} margin={{ top: 8, right: 16, left: -8, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="etiqueta" tick={{ fontSize: 10, fill: '#64748B' }} minTickGap={26} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} />
                          <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Line type="monotone" dataKey="caudalBocatoma" name="Bocatoma (L/s)" stroke="#0F172A" strokeWidth={2} connectNulls dot={{ r: 2.5, fill: '#0F172A' }} />
                          <Line type="monotone" dataKey="caudalSalida" name="Salida PTAP (L/s)" stroke="#C8102E" strokeWidth={2} connectNulls dot={{ r: 2.5, fill: '#C8102E' }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              );
            }

            if (f.id === 'flujo_deltas_comp') {
              const hay = datosFlujosRango.some(
                (d) => d.deltaSalida !== null || d.deltaConsumo !== null
              );
              return (
                <div
                  key={f.id}
                  data-chart-title={tituloGrafico}
                  className="rounded-lg border border-slate-200 bg-white p-4 print-break-inside-avoid"
                >
                  <div className="mb-3 flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{f.label}</h3>
                    <span className="font-mono text-xs text-slate-500">m³ / lectura</span>
                  </div>
                  {!hay ? (
                    <div className="flex h-52 items-center justify-center text-xs text-slate-400">
                      Se requieren al menos dos lecturas de totalizador
                    </div>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={datosFlujosRango} margin={{ top: 8, right: 16, left: -8, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                          <XAxis dataKey="etiqueta" tick={{ fontSize: 10, fill: '#64748B' }} minTickGap={26} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} />
                          <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                          <Legend wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="deltaSalida" name="Salida PTAP (Δ m³)" fill="#16A34A" radius={[3, 3, 0, 0]} />
                          <Bar dataKey="deltaConsumo" name="Consumo Planta (Δ m³)" fill="#0F172A" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              );
            }

            const keyMap = {
              flujo_caudal_bocatoma: { key: 'caudalBocatoma', unidad: 'L/s', color: '#0F172A' },
              flujo_caudal_salida: { key: 'caudalSalida', unidad: 'L/s', color: '#C8102E' },
              flujo_totalizador_salida: { key: 'totalizadorSalida', unidad: 'm³', color: '#16A34A' },
              flujo_totalizador_consumo: { key: 'totalizadorConsumo', unidad: 'm³', color: '#0F172A' },
            } as const;
            const cfg = keyMap[f.id];
            const serie = datosFlujosRango
              .map((d) => ({ etiqueta: d.etiqueta, valor: d[cfg.key] }))
              .filter((item): item is { etiqueta: string; valor: number } => item.valor !== null);

            return (
              <div
                key={f.id}
                data-chart-title={tituloGrafico}
                className="rounded-lg border border-slate-200 bg-white p-4 print-break-inside-avoid"
              >
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{f.label}</h3>
                  <span className="font-mono text-xs text-slate-500">{cfg.unidad}</span>
                </div>
                {serie.length === 0 ? (
                  <div className="flex h-52 items-center justify-center text-xs text-slate-400">
                    Sin lecturas en este rango
                  </div>
                ) : (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={serie} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="etiqueta" tick={{ fontSize: 10, fill: '#64748B' }} minTickGap={26} tickLine={false} />
                        <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} domain={['auto', 'auto']} />
                        <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                        <Line type="monotone" dataKey="valor" name={f.label} stroke={cfg.color} strokeWidth={2} dot={{ r: 2.5, fill: cfg.color }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            );
          })}

          {camposSeleccionados.map((campo) => {
            const data = registrosEnRango
              .map((r) => {
                const raw = r[campo.id];
                if (raw === undefined || raw === null || raw === '') return null;
                const val = parseFloat(String(raw));
                if (Number.isNaN(val)) return null;
                return {
                  etiqueta: `${formatearFechaCorta(r.fechaISO)} ${formatearHora(r.fechaISO)}`,
                  valor: val,
                };
              })
              .filter((d): d is NonNullable<typeof d> => d !== null);

            const lim = obtenerValorLimiteNumerico(campo);
            const tituloGrafico = `${MAPA_PUNTOS[campo.punto || '']?.etiquetaCorta || ''} — ${campo.labelCorto || campo.label} (${rangoTexto})`;

            return (
              <div
                key={campo.id}
                data-chart-title={tituloGrafico}
                className="rounded-lg border border-slate-200 bg-white p-4 print-break-inside-avoid"
              >
                <div className="mb-3 flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{campo.label}</h3>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {lim.min !== undefined && lim.max !== undefined
                      ? `${lim.min} – ${lim.max}`
                      : lim.max !== undefined
                      ? `Máx ${lim.max}`
                      : ''}
                  </span>
                </div>

                {data.length === 0 ? (
                  <div className="flex h-52 items-center justify-center text-xs text-slate-400">
                    Sin lecturas en este rango
                  </div>
                ) : (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={data} margin={{ top: 8, right: 16, left: -8, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="etiqueta"
                          tick={{ fontSize: 10, fill: '#64748B' }}
                          minTickGap={26}
                          tickLine={false}
                        />
                        <YAxis tick={{ fontSize: 10, fill: '#64748B' }} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        {lim.max !== undefined && (
                          <ReferenceLine y={lim.max} stroke="#DC2626" strokeDasharray="4 4" />
                        )}
                        {lim.min !== undefined && (
                          <ReferenceLine y={lim.min} stroke="#D97706" strokeDasharray="4 4" />
                        )}
                        <Line
                          type="monotone"
                          dataKey="valor"
                          name={campo.labelCorto || campo.label}
                          stroke="#0F172A"
                          strokeWidth={2}
                          dot={{ r: 2.5, fill: '#C8102E' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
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
