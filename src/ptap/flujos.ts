import { formatearFechaCorta, formatearHora, textoFechaLocal } from './constants';
import type { RegistroPTAP } from './types';

function parseNumeroSeguro(raw: unknown): number {
  if (raw === undefined || raw === null || raw === '') return NaN;
  const cleaned = String(raw).trim().replace(',', '.');
  return parseFloat(cleaned);
}

export interface PuntoFlujoLectura {
  id: string;
  fechaISO: string;
  diaKey: string;
  diaLabel: string;
  etiqueta: string;
  hora: string;
  caudalBocatoma: number | null;
  caudalSalida: number | null;
  totalizadorSalida: number | null;
  totalizadorConsumo: number | null;
  deltaSalida: number | null;
  deltaConsumo: number | null;
  tratadaAcumulada: number;
  consumidaAcumulada: number;
  balance: number | null;
  relacionPct: number | null;
}

export interface PuntoBalanceDiario {
  diaKey: string;
  etiqueta: string;
  tratada: number;
  consumida: number;
  balance: number;
  relacionPct: number | null;
  lecturas: number;
}

export interface ResumenBalanceAgua {
  hayCaudales: boolean;
  hayTotalizadores: boolean;
  hayDeltas: boolean;
  promBoc: number | null;
  promSal: number | null;
  prodTotal: number;
  consTotal: number;
  balanceTotal: number;
  relacionGlobalPct: number | null;
  razonTexto: string | null;
  diasConDatos: number;
  promTratadaDiaria: number | null;
  promConsumoDiario: number | null;
  primerTotSal: number | null;
  ultimoTotSal: number | null;
  basePrevTotSal: number | null;
  primerTotCons: number | null;
  ultimoTotCons: number | null;
  basePrevTotCons: number | null;
  primeraHora: string | null;
  ultimaHora: string | null;
  lecturasCount: number;
}

/**
 * Calcula caudales, totalizadores, deltas (tratada/consumida), acumulado progresivo,
 * balance diario y relación Consumo/Tratada (%) usando la lectura previa al rango como semilla.
 */
export function calcularBalanceFlujos(
  todosRegistros: RegistroPTAP[],
  registrosFiltrados: RegistroPTAP[]
): {
  porLectura: PuntoFlujoLectura[];
  porDia: PuntoBalanceDiario[];
  resumen: ResumenBalanceAgua;
} {
  let prevTotSalida: number | null = null;
  let prevTotConsumo: number | null = null;

  const ordenGlobal = [...todosRegistros].sort(
    (a, b) => new Date(a.fechaISO).getTime() - new Date(b.fechaISO).getTime()
  );
  const primerTs =
    registrosFiltrados.length > 0 ? new Date(registrosFiltrados[0].fechaISO).getTime() : 0;

  if (primerTs > 0) {
    ordenGlobal.forEach((r) => {
      if (new Date(r.fechaISO).getTime() < primerTs) {
        const s = parseNumeroSeguro(r.totalizador_salida);
        if (!Number.isNaN(s)) prevTotSalida = s;
        const c = parseNumeroSeguro(r.totalizador_consumo);
        if (!Number.isNaN(c)) prevTotConsumo = c;
      }
    });
  }

  const basePrevTotSal = prevTotSalida;
  const basePrevTotCons = prevTotConsumo;

  let tratadaAcum = 0;
  let consumidaAcum = 0;

  const porLectura: PuntoFlujoLectura[] = registrosFiltrados.map((r) => {
    const fecha = new Date(r.fechaISO);
    const diaKey = textoFechaLocal(fecha);
    const diaLabel = formatearFechaCorta(r.fechaISO);
    const hora = formatearHora(r.fechaISO);
    const etiqueta = `${diaLabel} ${hora}`;

    const bocatomaNum = parseNumeroSeguro(r.caudal_bocatoma);
    const salidaCaudalNum = parseNumeroSeguro(r.caudal_salida);
    const totSalNum = parseNumeroSeguro(r.totalizador_salida);
    const totConsNum = parseNumeroSeguro(r.totalizador_consumo);

    let deltaSalida: number | null = null;
    const calcSal = parseNumeroSeguro(r.agua_tratada_calculada);
    if (!Number.isNaN(totSalNum) && prevTotSalida !== null && totSalNum >= prevTotSalida) {
      deltaSalida = Number((totSalNum - prevTotSalida).toFixed(2));
    } else if (!Number.isNaN(calcSal) && calcSal >= 0) {
      deltaSalida = Number(calcSal.toFixed(2));
    }
    if (!Number.isNaN(totSalNum)) prevTotSalida = totSalNum;

    let deltaConsumo: number | null = null;
    const calcCons = parseNumeroSeguro(r.consumo_calculado);
    if (!Number.isNaN(totConsNum) && prevTotConsumo !== null && totConsNum >= prevTotConsumo) {
      deltaConsumo = Number((totConsNum - prevTotConsumo).toFixed(2));
    } else if (!Number.isNaN(calcCons) && calcCons >= 0) {
      deltaConsumo = Number(calcCons.toFixed(2));
    }
    if (!Number.isNaN(totConsNum)) prevTotConsumo = totConsNum;

    if (deltaSalida !== null) tratadaAcum = Number((tratadaAcum + deltaSalida).toFixed(2));
    if (deltaConsumo !== null) consumidaAcum = Number((consumidaAcum + deltaConsumo).toFixed(2));

    const balance =
      deltaSalida !== null || deltaConsumo !== null
        ? Number(((deltaSalida ?? 0) - (deltaConsumo ?? 0)).toFixed(2))
        : null;
    const relacionPct =
      deltaSalida !== null && deltaSalida > 0 && deltaConsumo !== null
        ? Number(((deltaConsumo / deltaSalida) * 100).toFixed(1))
        : null;

    return {
      id: r.id,
      fechaISO: r.fechaISO,
      diaKey,
      diaLabel,
      etiqueta,
      hora,
      caudalBocatoma: Number.isNaN(bocatomaNum) ? null : bocatomaNum,
      caudalSalida: Number.isNaN(salidaCaudalNum) ? null : salidaCaudalNum,
      totalizadorSalida: Number.isNaN(totSalNum) ? null : totSalNum,
      totalizadorConsumo: Number.isNaN(totConsNum) ? null : totConsNum,
      deltaSalida,
      deltaConsumo,
      tratadaAcumulada: tratadaAcum,
      consumidaAcumulada: consumidaAcum,
      balance,
      relacionPct,
    };
  });

  // Agrupación diaria para analizar por día o comparar múltiples días
  const mapaDias = new Map<
    string,
    { diaLabel: string; tratada: number; consumida: number; lecturas: number; hayDelta: boolean }
  >();

  porLectura.forEach((p) => {
    const actual = mapaDias.get(p.diaKey) ?? {
      diaLabel: p.diaLabel,
      tratada: 0,
      consumida: 0,
      lecturas: 0,
      hayDelta: false,
    };
    if (p.deltaSalida !== null) {
      actual.tratada += p.deltaSalida;
      actual.hayDelta = true;
    }
    if (p.deltaConsumo !== null) {
      actual.consumida += p.deltaConsumo;
      actual.hayDelta = true;
    }
    actual.lecturas += 1;
    mapaDias.set(p.diaKey, actual);
  });

  const porDia: PuntoBalanceDiario[] = [...mapaDias.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .filter(([, d]) => d.hayDelta)
    .map(([diaKey, d]) => {
      const tratada = Number(d.tratada.toFixed(2));
      const consumida = Number(d.consumida.toFixed(2));
      const balance = Number((tratada - consumida).toFixed(2));
      const relacionPct = tratada > 0 ? Number(((consumida / tratada) * 100).toFixed(1)) : null;
      return {
        diaKey,
        etiqueta: d.diaLabel,
        tratada,
        consumida,
        balance,
        relacionPct,
        lecturas: d.lecturas,
      };
    });

  const boc = porLectura.map((d) => d.caudalBocatoma).filter((v): v is number => v !== null);
  const sal = porLectura.map((d) => d.caudalSalida).filter((v): v is number => v !== null);
  const hayCaudales = boc.length > 0 || sal.length > 0;
  const hayTotalizadores = porLectura.some(
    (d) => d.totalizadorSalida !== null || d.totalizadorConsumo !== null
  );
  const hayDeltas = porLectura.some(
    (d) => d.deltaSalida !== null || d.deltaConsumo !== null
  );

  const promBoc = boc.length > 0 ? boc.reduce((a, b) => a + b, 0) / boc.length : null;
  const promSal = sal.length > 0 ? sal.reduce((a, b) => a + b, 0) / sal.length : null;
  const prodTotal = Number(porLectura.reduce((s, d) => s + (d.deltaSalida ?? 0), 0).toFixed(2));
  const consTotal = Number(porLectura.reduce((s, d) => s + (d.deltaConsumo ?? 0), 0).toFixed(2));
  const balanceTotal = Number((prodTotal - consTotal).toFixed(2));
  const relacionGlobalPct =
    prodTotal > 0 ? Number(((consTotal / prodTotal) * 100).toFixed(1)) : null;

  const razonTexto =
    prodTotal > 0
      ? `${(consTotal / prodTotal).toFixed(2)} m³ consumidos por cada 1 m³ tratado`
      : null;

  const diasConDatos = porDia.length;
  const promTratadaDiaria = diasConDatos > 0 ? Number((prodTotal / diasConDatos).toFixed(1)) : null;
  const promConsumoDiario = diasConDatos > 0 ? Number((consTotal / diasConDatos).toFixed(1)) : null;

  const primerTotSal = porLectura.find((d) => d.totalizadorSalida !== null)?.totalizadorSalida ?? null;
  const ultimoTotSal =
    [...porLectura].reverse().find((d) => d.totalizadorSalida !== null)?.totalizadorSalida ?? null;
  const primerTotCons = porLectura.find((d) => d.totalizadorConsumo !== null)?.totalizadorConsumo ?? null;
  const ultimoTotCons =
    [...porLectura].reverse().find((d) => d.totalizadorConsumo !== null)?.totalizadorConsumo ?? null;

  const primeraHora = porLectura.length > 0 ? porLectura[0].hora : null;
  const ultimaHora = porLectura.length > 0 ? porLectura[porLectura.length - 1].hora : null;

  return {
    porLectura,
    porDia,
    resumen: {
      hayCaudales,
      hayTotalizadores,
      hayDeltas,
      promBoc,
      promSal,
      prodTotal,
      consTotal,
      balanceTotal,
      relacionGlobalPct,
      razonTexto,
      diasConDatos,
      promTratadaDiaria,
      promConsumoDiario,
      primerTotSal,
      ultimoTotSal,
      basePrevTotSal,
      primerTotCons,
      ultimoTotCons,
      basePrevTotCons,
      primeraHora,
      ultimaHora,
      lecturasCount: porLectura.length,
    },
  };
}
