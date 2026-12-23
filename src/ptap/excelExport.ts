import ExcelJS from 'exceljs';
import {
  CAMPOS,
  MAPA_CAMPOS_EVALUADOS,
  PROTOCOLO_REFERENCIA,
  PUNTOS_MUESTREO,
  calcularCumplimiento,
  evaluarCampo,
  formatearAccionCorrectiva,
  formatearFecha,
  peorEstado,
} from './constants';
import type { AlertaSupervisor, MantenimientoItem, RegistroPTAP } from './types';

const COLOR_VERDE_CELDA = 'FFD1FAE5';
const COLOR_AMBAR_CELDA = 'FFFEF3C7';
const COLOR_ROJO_CELDA = 'FFFEE2E2';
const COLOR_HEADER_BG = 'FF0F172A';
const COLOR_SUBHEADER_BG = 'FFE2E8F0';
const COLOR_BRAND = 'FFC8102E';

export interface ChartImageExport {
  titulo: string;
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Convierte un elemento SVG de Recharts en una imagen PNG base64 lista para incrustar en Excel.
 */
export async function capturarSvgComoPng(
  svgElement: SVGSVGElement,
  titulo?: string,
  targetWidth = 960,
  targetHeight = 420
): Promise<ChartImageExport | null> {
  try {
    const cloned = svgElement.cloneNode(true) as SVGSVGElement;
    const rect = svgElement.getBoundingClientRect();
    const w = Math.max(rect.width || 800, 320);
    const h = Math.max(rect.height || 320, 200);
    cloned.setAttribute('width', String(w));
    cloned.setAttribute('height', String(h));
    cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(cloned);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const img = new Image();
    img.crossOrigin = 'anonymous';

    const loaded = await new Promise<boolean>((resolve) => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = url;
    });

    URL.revokeObjectURL(url);
    if (!loaded) return null;

    const canvas = document.createElement('canvas');
    const titleOffset = titulo ? 44 : 16;
    canvas.width = targetWidth;
    canvas.height = targetHeight + titleOffset;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (titulo) {
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(titulo, 24, 28);
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(24, 38);
      ctx.lineTo(canvas.width - 24, 38);
      ctx.stroke();
    }

    const scale = Math.min((targetWidth - 32) / w, (targetHeight - 16) / h);
    const drawW = w * scale;
    const drawH = h * scale;
    const offsetX = (targetWidth - drawW) / 2;
    ctx.drawImage(img, offsetX, titleOffset + 8, drawW, drawH);

    return {
      titulo: titulo || 'Gráfico PTAP',
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    };
  } catch {
    return null;
  }
}

export interface OpcionesExportacionExcel {
  registros: RegistroPTAP[];
  mantenimientos?: MantenimientoItem[];
  alertas?: AlertaSupervisor[];
  rangoTexto?: string;
  parametrosIncluidos?: string[];
  graficos?: ChartImageExport[];
}

export async function exportarRegistrosAExcel({
  registros,
  mantenimientos = [],
  alertas = [],
  rangoTexto,
  parametrosIncluidos,
  graficos = [],
}: OpcionesExportacionExcel): Promise<string> {
  const lista = [...registros].sort(
    (a, b) => new Date(a.fechaISO).getTime() - new Date(b.fechaISO).getTime()
  );

  if (lista.length === 0 && mantenimientos.length === 0 && alertas.length === 0) {
    throw new Error('No hay datos para exportar en el rango seleccionado.');
  }

  const fechaHoy = new Date().toISOString().slice(0, 10);
  const nombreArchivo = `Control_PTAP_SanMarino_${fechaHoy}.xlsx`;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Agroavícola San Marino · Control PTAP';
  workbook.created = new Date();

  // Hoja 1: Resumen Ejecutivo y Gráficos
  if (lista.length > 0) {
    const hojaResumen = workbook.addWorksheet('Resumen y Gráficos');
    hojaResumen.mergeCells('A1:G1');
    const titleCell = hojaResumen.getCell('A1');
    titleCell.value = `AGROAVÍCOLA SAN MARINO — CONTROL PTAP (${PROTOCOLO_REFERENCIA.codigo} v${PROTOCOLO_REFERENCIA.version})`;
    titleCell.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_BRAND } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    hojaResumen.getRow(1).height = 28;

    hojaResumen.mergeCells('A2:G2');
    const subCell = hojaResumen.getCell('A2');
    subCell.value = `Período analizado: ${rangoTexto || 'Todos los registros'}   |   Generado: ${formatearFecha(new Date().toISOString())}`;
    subCell.font = { size: 10, color: { argb: 'FF334155' } };
    subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_SUBHEADER_BG } };
    hojaResumen.getRow(2).height = 20;

    const stats = calcularCumplimiento(lista);
    const totalProd = lista.reduce((s, r) => s + (parseFloat(r.agua_tratada_calculada || '0') || 0), 0);
    const totalCons = lista.reduce((s, r) => s + (parseFloat(r.consumo_calculado || '0') || 0), 0);

    const kpiRows = [
      ['Indicador Operativo', 'Valor'],
      ['Total de Registros Analizados', lista.length],
      ['Cumplimiento Global (%)', `${stats.porcentaje.toFixed(1)}%`],
      ['Evaluaciones Dentro de Norma', stats.dentroNorma],
      ['Evaluaciones en Precaución', stats.precaucion],
      ['Evaluaciones Fuera de Norma', stats.fueraNorma],
      ['Agua Tratada Producida (m³)', Number(totalProd.toFixed(2))],
      ['Consumo Registrado (m³)', Number(totalCons.toFixed(2))],
    ];

    let rowCursor = 4;
    kpiRows.forEach((pair, i) => {
      const r = hojaResumen.getRow(rowCursor + i);
      r.getCell(1).value = pair[0];
      r.getCell(2).value = pair[1];
      if (i === 0) {
        r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        r.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_HEADER_BG } };
        r.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_HEADER_BG } };
      } else {
        r.getCell(1).font = { bold: true };
      }
    });

    // Tabla de cumplimiento por punto de muestreo
    const startPunto = rowCursor + kpiRows.length + 2;
    hojaResumen.getRow(startPunto).values = [
      'Punto de Muestreo',
      'Total Mediciones',
      'Cumple',
      'Precaución',
      'Fuera de Norma',
      '% Cumplimiento',
    ];
    const headerPunto = hojaResumen.getRow(startPunto);
    headerPunto.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    for (let c = 1; c <= 6; c++) {
      headerPunto.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_HEADER_BG } };
    }

    let pRow = startPunto + 1;
    PUNTOS_MUESTREO.forEach((p) => {
      let tot = 0;
      let ok = 0;
      let ambar = 0;
      let rojo = 0;
      lista.forEach((reg) => {
        Object.values(MAPA_CAMPOS_EVALUADOS).forEach((campo) => {
          if (campo.punto !== p.clave) return;
          const ev = evaluarCampo(campo, reg[campo.id]);
          if (!ev) return;
          tot += 1;
          if (ev.clase === 'verde') ok += 1;
          else if (ev.clase === 'ambar') ambar += 1;
          else rojo += 1;
        });
      });
      const pct = tot > 0 ? ((ok / tot) * 100).toFixed(1) + '%' : 'Sin datos';
      hojaResumen.getRow(pRow).values = [p.etiqueta, tot, ok, ambar, rojo, pct];
      pRow += 1;
    });

    hojaResumen.columns = [
      { width: 32 },
      { width: 18 },
      { width: 14 },
      { width: 14 },
      { width: 16 },
      { width: 18 },
      { width: 18 },
    ];

    // Incrustar gráficos PNG si existen
    if (graficos.length > 0) {
      let imgRow = pRow + 2;
      hojaResumen.getRow(imgRow - 1).getCell(1).value = 'GRÁFICOS DE PARÁMETROS SELECCIONADOS';
      hojaResumen.getRow(imgRow - 1).getCell(1).font = { bold: true, size: 11, color: { argb: COLOR_BRAND } };

      graficos.forEach((g) => {
        const base64 = g.dataUrl.split(',')[1];
        if (!base64) return;
        const imageId = workbook.addImage({ base64, extension: 'png' });
        hojaResumen.addImage(imageId, {
          tl: { col: 0, row: imgRow },
          ext: { width: 760, height: 340 },
        });
        imgRow += 19;
      });
    }
  }

  // Hoja 2: Registros PTAP detallados
  if (lista.length > 0) {
    const hoja = workbook.addWorksheet('Registros PTAP');
    const camposFiltrados = parametrosIncluidos && parametrosIncluidos.length > 0
      ? CAMPOS.filter(
          (c) =>
            !MAPA_CAMPOS_EVALUADOS[c.id] ||
            parametrosIncluidos.includes(c.id) ||
            c.id === 'correccion_fuera_norma'
        )
      : CAMPOS;

    const columnas = [
      { header: 'Fecha', key: 'fecha', width: 12 },
      { header: 'Hora', key: 'hora', width: 9 },
      ...camposFiltrados.map((c) => ({ header: c.label, key: c.id, width: 22 })),
      { header: 'Acciones Correctivas Estructuradas (PIP-A-SIG3-02)', key: 'acciones_pip', width: 42 },
      { header: 'Consumo Calculado (m³)', key: 'consumo_calculado', width: 20 },
      { header: 'Agua Tratada Producida (m³)', key: 'agua_tratada_calculada', width: 24 },
      { header: 'Estado de Conformidad', key: 'conformidad', width: 24 },
    ];

    hoja.columns = columnas;
    const hRow = hoja.getRow(1);
    hRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    hRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_HEADER_BG } };
    hoja.views = [{ state: 'frozen', ySplit: 1 }];

    lista.forEach((r) => {
      const d = new Date(r.fechaISO);
      const fila: Record<string, unknown> = {
        fecha: d.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' }),
        hora: d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
      };

      camposFiltrados.forEach((c) => {
        fila[c.id] = (r[c.id] as string | number | undefined) ?? '';
      });

      const accionesTxt = (r.acciones_correctivas ?? [])
        .map((a) => {
          const txt = formatearAccionCorrectiva(a);
          return txt ? `${a.parametroLabel}: ${txt}` : '';
        })
        .filter(Boolean)
        .join(' | ');

      fila.acciones_pip = accionesTxt || r.correccion_fuera_norma || '';
      fila.consumo_calculado = r.consumo_calculado ?? '';
      fila.agua_tratada_calculada = r.agua_tratada_calculada ?? '';

      const estado = peorEstado(r);
      fila.conformidad =
        estado === 'critico'
          ? 'Fuera de norma'
          : estado === 'alerta'
          ? 'Precaución'
          : 'Dentro de norma';

      const filaExcel = hoja.addRow(fila);

      camposFiltrados.forEach((c, idx) => {
        const campoEval = MAPA_CAMPOS_EVALUADOS[c.id];
        if (campoEval && r[c.id] !== '' && r[c.id] !== undefined) {
          const ev = evaluarCampo(campoEval, r[c.id]);
          if (ev) {
            const color =
              ev.clase === 'verde'
                ? COLOR_VERDE_CELDA
                : ev.clase === 'ambar'
                ? COLOR_AMBAR_CELDA
                : COLOR_ROJO_CELDA;
            filaExcel.getCell(idx + 3).fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: color },
            };
          }
        }
      });

      const colorEstado =
        estado === 'critico'
          ? COLOR_ROJO_CELDA
          : estado === 'alerta'
          ? COLOR_AMBAR_CELDA
          : COLOR_VERDE_CELDA;
      filaExcel.getCell(columnas.length).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: colorEstado },
      };
    });
  }

  // Hoja 3: Alertas y Desviaciones
  if (alertas.length > 0) {
    const hojaAlertas = workbook.addWorksheet('Alertas y Desviaciones');
    hojaAlertas.columns = [
      { header: 'Fecha / Hora', key: 'fecha', width: 18 },
      { header: 'Punto de Muestreo', key: 'punto', width: 24 },
      { header: 'Parámetro', key: 'parametro', width: 28 },
      { header: 'Valor', key: 'valor', width: 12 },
      { header: 'Límite', key: 'limite', width: 18 },
      { header: 'Severidad', key: 'severidad', width: 14 },
      { header: 'Estado Alerta', key: 'estado', width: 18 },
      { header: 'Acciones Aplicadas', key: 'acciones', width: 44 },
      { header: 'Responsable Turno', key: 'responsable', width: 22 },
      { header: 'Supervisor / Nota', key: 'supervisor', width: 34 },
    ];
    const ha = hojaAlertas.getRow(1);
    ha.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ha.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_HEADER_BG } };
    hojaAlertas.views = [{ state: 'frozen', ySplit: 1 }];

    alertas.forEach((a) => {
      const row = hojaAlertas.addRow({
        fecha: formatearFecha(a.fechaISO),
        punto: a.puntoEtiqueta,
        parametro: a.parametroLabel,
        valor: a.valor,
        limite: a.limiteTexto,
        severidad: a.severidad === 'critica' ? 'Crítica' : 'Precaución',
        estado:
          a.estado === 'atendida'
            ? 'Atendida'
            : a.estado === 'en_seguimiento'
            ? 'En seguimiento'
            : 'Activa',
        acciones: a.accionesAplicadas.join('; ') || 'Sin acción registrada',
        responsable: a.responsableTurno,
        supervisor: [a.supervisorNombre, a.notaSupervisor].filter(Boolean).join(' — '),
      });
      row.getCell(6).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: a.severidad === 'critica' ? COLOR_ROJO_CELDA : COLOR_AMBAR_CELDA },
      };
    });
  }

  // Hoja 4: Mantenimientos
  if (mantenimientos.length > 0) {
    const hojaMant = workbook.addWorksheet('Mantenimientos e Info');
    hojaMant.columns = [
      { header: 'Fecha', key: 'fecha', width: 14 },
      { header: 'Categoría', key: 'categoria', width: 28 },
      { header: 'Equipo / Área', key: 'equipo_area', width: 26 },
      { header: 'Responsable', key: 'responsable', width: 22 },
      { header: 'Descripción / Detalle', key: 'descripcion', width: 52 },
    ];
    const hm = hojaMant.getRow(1);
    hm.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    hm.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR_HEADER_BG } };
    hojaMant.views = [{ state: 'frozen', ySplit: 1 }];

    [...mantenimientos]
      .sort((a, b) => new Date(b.fechaISO).getTime() - new Date(a.fechaISO).getTime())
      .forEach((m) => {
        hojaMant.addRow({
          fecha: m.fecha || new Date(m.fechaISO).toLocaleDateString('es-CO'),
          categoria: m.categoria,
          equipo_area: m.equipo_area,
          responsable: m.responsable,
          descripcion: m.descripcion,
        });
      });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nombreArchivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return nombreArchivo;
}

export function exportarRegistrosACSV(registros: RegistroPTAP[]): string {
  const lista = [...registros].sort(
    (a, b) => new Date(a.fechaISO).getTime() - new Date(b.fechaISO).getTime()
  );
  const headers = [
    'Fecha',
    'Hora',
    ...CAMPOS.map((c) => c.label),
    'Acciones Correctivas PIP-A-SIG3-02',
    'Agua Tratada (m3)',
    'Consumo (m3)',
    'Conformidad',
  ];

  const escapar = (v: unknown) => {
    const s = String(v ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };

  const rows = lista.map((r) => {
    const d = new Date(r.fechaISO);
    const accionesTxt = (r.acciones_correctivas ?? [])
      .map((a) => {
        const txt = formatearAccionCorrectiva(a);
        return txt ? `${a.parametroLabel}: ${txt}` : '';
      })
      .filter(Boolean)
      .join(' | ');
    const estado = peorEstado(r);
    return [
      d.toLocaleDateString('es-CO'),
      d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
      ...CAMPOS.map((c) => r[c.id] ?? ''),
      accionesTxt || r.correccion_fuera_norma || '',
      r.agua_tratada_calculada ?? '',
      r.consumo_calculado ?? '',
      estado === 'critico' ? 'Fuera de norma' : estado === 'alerta' ? 'Precaución' : 'Dentro de norma',
    ]
      .map(escapar)
      .join(',');
  });

  const csv = [headers.map(escapar).join(','), ...rows].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const nombre = `Control_PTAP_SanMarino_${new Date().toISOString().slice(0, 10)}.csv`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nombre;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return nombre;
}
