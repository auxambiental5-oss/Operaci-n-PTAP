import type {
  AccionCorrectivaRegistrada,
  AlertaSupervisor,
  CampoDefinicion,
  DesviacionDetectada,
  EstadoRegistro,
  OpcionCorreccion,
  PuntoMuestreo,
  RegistroPTAP,
  ResultadoEvaluacion,
  TipoParametroEvaluado,
} from './types';

export const PROTOCOLO_REFERENCIA = {
  codigo: 'PIP-A-SIG3-02',
  titulo: 'Programa Calidad del Agua',
  version: '07',
  fecha: '05-Nov-2026',
  normativaComplementaria: 'Res. 2115 de 2007',
};

export const CATEGORIAS_MANTENIMIENTO = [
  'Cambio de lechos filtrantes',
  'Lavado de tanques',
  'Lavado de tuberías / Red',
  'Mantenimiento preventivo',
  'Mantenimiento correctivo',
  'Calibración / Verificación',
  'Ensayo de jarras',
  'Información importante',
];

export const PUNTOS_MUESTREO: PuntoMuestreo[] = [
  {
    clave: 'agua_cruda',
    etiqueta: 'Agua Cruda',
    etiquetaCorta: 'Agua Cruda',
    cloro: false,
    od: true,
    color: true,
    dureza: true,
    turbLimite: 1000,
    turbLimiteNota: '< 1000 NTU (PIP-A-SIG3-02 v07)',
    turbPrecaucion: 800,
    colorLimite: 1000,
    durezaLimite: 300,
  },
  {
    clave: 'sedimentadores',
    etiqueta: 'PTAP (Sedimentadores)',
    etiquetaCorta: 'Sedimentadores',
    cloro: false,
    color: true,
    turbLimite: 5,
    turbLimiteNota: '< 5 NTU (PIP-A-SIG3-02 v07)',
    turbPrecaucion: 4,
    colorLimite: 15,
  },
  {
    clave: 'salida_ptap',
    etiqueta: 'Salida PTAP (Agua Tratada)',
    etiquetaCorta: 'Salida PTAP',
    cloro: false,
    color: true,
    turbLimite: 1,
    turbLimiteNota: '< 1 NTU (PIP-A-SIG3-02 v07)',
    turbPrecaucion: 0.5,
    colorLimite: 15,
  },
  {
    clave: 'tanque1',
    etiqueta: 'Tanque de Almacenamiento 1',
    etiquetaCorta: 'Tanque 1',
    cloro: true,
    turbLimite: 1.5,
    turbLimiteNota: '< 1,5 NTU (PIP-A-SIG3-02 v07)',
    turbPrecaucion: 1.0,
    cloroMin: 0.5,
    cloroMax: 1.5,
    cloroAccionMax: 1.5,
  },
  {
    clave: 'tanque2',
    etiqueta: 'Tanque de Almacenamiento 2',
    etiquetaCorta: 'Tanque 2',
    cloro: true,
    turbLimite: 1.5,
    turbLimiteNota: '< 1,5 NTU (PIP-A-SIG3-02 v07)',
    turbPrecaucion: 1.0,
    cloroMin: 0.5,
    cloroMax: 1.5,
    cloroAccionMax: 1.5,
  },
  {
    clave: 'red_distribucion',
    etiqueta: 'Red de Distribución',
    etiquetaCorta: 'Red Distribución',
    cloro: true,
    turbLimite: 2,
    turbLimiteNota: '< 2 NTU (PIP-A-SIG3-02 v07)',
    turbPrecaucion: 1.5,
    cloroMin: 0.5,
    cloroMax: 1.0,
    cloroAccionMax: 1.5,
  },
];

export const MAPA_PUNTOS: Record<string, PuntoMuestreo> = Object.fromEntries(
  PUNTOS_MUESTREO.map((p) => [p.clave, p])
);

export const CAMPOS_TURNO: CampoDefinicion[] = [
  { id: 'responsable_turno', label: 'Responsable del Turno' },
  { id: 'turno_duracion', label: 'Duración del Turno' },
  { id: 'turno_numero', label: 'Turno' },
  { id: 'horario_programado', label: 'Horario Programado' },
  { id: 'hora_registro', label: 'Hora Real de Registro' },
  { id: 'estado_dato', label: 'Estado de la Toma de Datos' },
  { id: 'motivo_no_tomado', label: 'Motivo — Dato No Tomado' },
];

export const CAMPOS_INGRESO: CampoDefinicion[] = [
  { id: 'caudal_bocatoma', label: 'Caudal Bocatoma (L/s)', unidad: 'L/s' },
];

export const CAMPOS_PUNTOS: CampoDefinicion[] = [];
PUNTOS_MUESTREO.forEach((p) => {
  CAMPOS_PUNTOS.push({
    id: `${p.clave}_temp`,
    label: `Temp. ${p.etiquetaCorta} (°C)`,
    labelCorto: 'Temperatura',
    punto: p.clave,
    unidad: '°C',
    step: '0.1',
  });
  CAMPOS_PUNTOS.push({
    id: `${p.clave}_ph`,
    label: `pH ${p.etiquetaCorta}`,
    labelCorto: 'pH',
    punto: p.clave,
    tipo: 'ph',
    step: '0.01',
  });
  CAMPOS_PUNTOS.push({
    id: `${p.clave}_turb`,
    label: `Turbiedad ${p.etiquetaCorta} (NTU)`,
    labelCorto: 'Turbiedad',
    punto: p.clave,
    unidad: 'NTU',
    tipo: 'turb',
    turbLimite: p.turbLimite,
    step: '0.01',
  });
  if (p.color) {
    CAMPOS_PUNTOS.push({
      id: `${p.clave}_color`,
      label: `Color ${p.etiquetaCorta} (UPC)`,
      labelCorto: 'Color',
      punto: p.clave,
      unidad: 'UPC',
      tipo: 'color',
      colorLimite: p.colorLimite,
      step: '0.1',
    });
  }
  if (p.dureza) {
    CAMPOS_PUNTOS.push({
      id: `${p.clave}_dureza`,
      label: `Dureza ${p.etiquetaCorta} (mg/L)`,
      labelCorto: 'Dureza',
      punto: p.clave,
      unidad: 'mg/L',
      tipo: 'dureza',
      durezaLimite: p.durezaLimite,
      step: '0.1',
    });
  }
  if (p.od) {
    CAMPOS_PUNTOS.push({
      id: `${p.clave}_od`,
      label: `OD ${p.etiquetaCorta} (mg/L)`,
      labelCorto: 'Oxígeno Disuelto',
      punto: p.clave,
      unidad: 'mg/L',
      step: '0.01',
    });
  }
  if (p.cloro) {
    CAMPOS_PUNTOS.push({
      id: `${p.clave}_cloro`,
      label: `Cloro Residual ${p.etiquetaCorta} (mgCl/L)`,
      labelCorto: 'Cloro Residual',
      punto: p.clave,
      unidad: 'mgCl/L',
      tipo: 'cloro',
      cloroMin: p.cloroMin,
      cloroMax: p.cloroMax,
      cloroAccionMax: p.cloroAccionMax,
      step: '0.01',
    });
  }
});

export const MAPA_CAMPOS_EVALUADOS: Record<string, CampoDefinicion> = {};
CAMPOS_PUNTOS.forEach((c) => {
  if (c.tipo) MAPA_CAMPOS_EVALUADOS[c.id] = c;
});

export const CAMPOS_DOSIFICACION_FLUJOS: CampoDefinicion[] = [
  { id: 'bomba_precloracion', label: 'Bomba Precloración (%)', unidad: '%' },
  { id: 'dosif_precloracion', label: 'Dosif. Precloración (mg/L)', unidad: 'mg/L' },
  { id: 'bomba_cloro', label: 'Bomba Cloro (%)', unidad: '%' },
  { id: 'dosif_cloro', label: 'Dosif. Cloro (mg/L)', unidad: 'mg/L' },
  { id: 'bomba_coag', label: 'Bomba Coagulante (%)', unidad: '%' },
  { id: 'dosif_coag', label: 'Dosif. Coagulante (mg/L)', unidad: 'mg/L' },
  { id: 'bomba_floc', label: 'Bomba Floculante (%)', unidad: '%' },
  { id: 'dosif_floc', label: 'Dosif. Floculante (mg/L)', unidad: 'mg/L' },
  { id: 'bomba_floc_sed1', label: 'Bomba Floculante Sedimentador 1 (%)', unidad: '%' },
  { id: 'caudal_salida', label: 'Caudal Salida (L/s)', unidad: 'L/s' },
  { id: 'totalizador_salida', label: 'Totalizador Salida (m³)', unidad: 'm³' },
  { id: 'totalizador_consumo', label: 'Totalizador Consumo (m³)', unidad: 'm³' },
  { id: 'nivel_tanque1_pct', label: 'Nivel Tanque 1 (%)', unidad: '%' },
  { id: 'nivel_tanque2_pct', label: 'Nivel Tanque 2 (%)', unidad: '%' },
];

export const CAMPOS_CALIBRACION: CampoDefinicion[] = [
  { id: 'fecha_calibracion', label: 'Fecha Calibración Equipos de Laboratorio' },
];

export const CAMPOS_OPERACION: CampoDefinicion[] = [
  { id: 'correccion_fuera_norma', label: 'Corrección Realizada (Resumen)' },
  { id: 'hora_arranque_tratamiento', label: 'Hora Arranque Tratamiento' },
  { id: 'hora_finalizacion_tratamiento', label: 'Hora Finalización Tratamiento' },
  { id: 'motivo_parada', label: 'Motivo de Parada de Producción' },
  { id: 'equipos_falla', label: 'Equipos con Falla / Sin Medición' },
  { id: 'detalle_falla_equipos', label: 'Detalle Falla de Equipos' },
  { id: 'observacion_general', label: 'Observaciones Generales' },
];

export const CAMPOS: CampoDefinicion[] = [
  ...CAMPOS_TURNO,
  ...CAMPOS_INGRESO,
  ...CAMPOS_PUNTOS,
  ...CAMPOS_DOSIFICACION_FLUJOS,
  ...CAMPOS_CALIBRACION,
  ...CAMPOS_OPERACION,
];

export const EQUIPOS_PLANTA = [
  'Turbidímetro',
  'pH-metro',
  'Colorímetro de Cloro',
  'Colorímetro (Color)',
  'Oxímetro (OD)',
  'Caudalímetro Bocatoma',
  'Caudalímetro Salida',
  'Totalizador Salida',
  'Totalizador Consumo',
  'Bomba Precloración',
  'Bomba Cloro',
  'Bomba Coagulante',
  'Bomba Floculante',
  'Termómetro / Sonda Temp.',
];

export const HORARIOS_PROGRAMADOS = [
  '00:00',
  '02:00',
  '04:00',
  '06:00',
  '08:00',
  '10:00',
  '12:00',
  '14:00',
  '16:00',
  '18:00',
  '20:00',
  '22:00',
];

export const TURNOS: Record<'8 horas' | '12 horas', { n: number; ini: number; fin: number }[]> = {
  '8 horas': [
    { n: 1, ini: 0, fin: 8 },
    { n: 2, ini: 8, fin: 16 },
    { n: 3, ini: 16, fin: 24 },
  ],
  '12 horas': [
    { n: 1, ini: 0, fin: 12 },
    { n: 2, ini: 12, fin: 24 },
  ],
};

/**
 * Catálogo oficial de acciones correctivas transcrito del documento
 * PIP-A-SIG3-02 · Programa Calidad del Agua · Versión 07 · 05-Nov-2026 (pág. 12 de 17).
 */
export const CATALOGO_CORRECCIONES_PIP: OpcionCorreccion[] = [
  // Agua Cruda
  {
    id: 'ac_turb_suspender',
    punto: 'agua_cruda',
    parametro: 'turb',
    etiqueta: 'Suspender actividades de tratamiento',
    detalle: 'Detener el tratamiento y monitorear turbiedad en Agua Cruda hasta volver por debajo de 1000 NTU.',
    prioridad: 'alta',
  },
  {
    id: 'ac_turb_monitorear',
    punto: 'agua_cruda',
    parametro: 'turb',
    etiqueta: 'Monitoreo continuo hasta recuperar límite (<1000 NTU)',
    detalle: 'Realizar seguimiento de la fuente de captación antes de reactivar el ingreso.',
    prioridad: 'alta',
  },
  {
    id: 'ac_color_suspender',
    punto: 'agua_cruda',
    parametro: 'color',
    etiqueta: 'Suspender actividades de tratamiento y monitorear',
    detalle: 'Mantener tratamiento detenido hasta que el color en Agua Cruda esté por debajo de 1000 UPC.',
    prioridad: 'alta',
  },
  {
    id: 'ac_dureza_suspender',
    punto: 'agua_cruda',
    parametro: 'dureza',
    etiqueta: 'Suspender actividades de tratamiento y monitorear',
    detalle: 'Mantener tratamiento detenido hasta que la dureza en Agua Cruda esté por debajo de 300 mg/L.',
    prioridad: 'alta',
  },

  // PTAP (Sedimentadores)
  {
    id: 'sed_turb_jarras',
    punto: 'sedimentadores',
    parametro: 'turb',
    etiqueta: 'Ensayo de jarras y ajuste inmediato de dosis química',
    detalle: 'Verificar la dosis de coagulante/floculante mediante ensayo de jarras y ajustar bombas inmediatamente.',
    prioridad: 'alta',
  },
  {
    id: 'sed_turb_retrolavado',
    punto: 'sedimentadores',
    parametro: 'turb',
    etiqueta: 'Retrolavado en filtros posterior al ajuste',
    detalle: 'Después de realizar los ajustes de dosificación, ejecutar un retrolavado en filtros.¹',
    prioridad: 'alta',
  },
  {
    id: 'sed_color_jarras',
    punto: 'sedimentadores',
    parametro: 'color',
    etiqueta: 'Ensayo de jarras y ajuste inmediato de dosis química',
    detalle: 'Verificar dosis de químico para remoción de color y ajustar inmediatamente.',
    prioridad: 'alta',
  },

  // Salida PTAP
  {
    id: 'sal_turb_retrolavado',
    punto: 'salida_ptap',
    parametro: 'turb',
    etiqueta: 'Retrolavado de filtros',
    detalle: 'Ejecutar retrolavado de filtros al superar 1 NTU en Salida PTAP.',
    prioridad: 'alta',
  },
  {
    id: 'sal_turb_verificar_sed',
    punto: 'salida_ptap',
    parametro: 'turb',
    etiqueta: 'Verificar sedimentadores y dosis de descarga',
    detalle: 'Revisar parámetros en sedimentadores para determinar la variabilidad y corregir dosis de descarga.',
    prioridad: 'alta',
  },
  {
    id: 'sal_color_suspender',
    punto: 'salida_ptap',
    parametro: 'color',
    etiqueta: 'Suspender tratamiento y retrolavar filtros',
    detalle: 'Si el color supera 15 UPC en Salida PTAP, detener el tratamiento y realizar retrolavado de filtros.',
    prioridad: 'alta',
  },

  // Tanques de almacenamiento (aplica a tanque1 y tanque2)
  {
    id: 'tq_cloro_adicionar',
    punto: 'tanques',
    parametro: 'cloro',
    condicion: 'bajo',
    etiqueta: 'Adicionar 1 L de hipoclorito de sodio en cada tanque',
    detalle: 'Aplicable cuando el cloro residual es inferior a 0,5 mgCl/L.',
    prioridad: 'alta',
  },
  {
    id: 'tq_cloro_bajar_bomba',
    punto: 'tanques',
    parametro: 'cloro',
    condicion: 'alto',
    etiqueta: 'Bajar % de capacidad de la bomba dosificadora (mín. 15%)',
    detalle: 'Aplicable cuando el cloro residual supera 1,5 mgCl/L. Límite inferior aceptable de la bomba: 15%.',
    prioridad: 'alta',
  },
  {
    id: 'tq_turb_verificar_previos',
    punto: 'tanques',
    parametro: 'turb',
    condicion: 'leve',
    etiqueta: 'Verificar sistemas anteriores e identificar punto de desviación',
    detalle: 'Si la desviación proviene de filtración, realizar retrolavado y replicar acciones de Salida PTAP.',
    prioridad: 'media',
  },
  {
    id: 'tq_turb_suspender_io',
    punto: 'tanques',
    parametro: 'turb',
    condicion: 'media',
    etiqueta: 'Suspender salida e ingreso de agua tratada al tanque',
    detalle: 'Obligatorio cuando la turbiedad supera 2 NTU en tanque de almacenamiento.',
    requiereNivelTanque: true,
    prioridad: 'alta',
  },
  {
    id: 'tq_turb_desocupar_menor20',
    punto: 'tanques',
    parametro: 'turb',
    condicion: 'media',
    etiqueta: 'Nivel < 20%: desocupar tanque e iniciar llenado',
    detalle: 'Si el nivel reservado es inferior al 20% con turbiedad > 2 NTU.',
    requiereNivelTanque: true,
    prioridad: 'alta',
  },
  {
    id: 'tq_turb_repetir_30min',
    punto: 'tanques',
    parametro: 'turb',
    condicion: 'media',
    etiqueta: 'Nivel > 20%: repetir muestra a los 30 min (salida/ingreso suspendido)²',
    detalle: 'Programar verificación obligatoria 30 minutos después de la desviación.',
    requiereSeguimientoMin: 30,
    requiereNivelTanque: true,
    prioridad: 'alta',
  },
  {
    id: 'tq_turb_desocupar_mayor5',
    punto: 'tanques',
    parametro: 'turb',
    condicion: 'critica',
    etiqueta: 'Desocupar el tanque (> 5 NTU)',
    detalle: 'Acción inmediata obligatoria cuando la turbiedad supera 5 NTU.',
    prioridad: 'alta',
  },

  // Red de distribución
  {
    id: 'red_cloro_adicionar',
    punto: 'red_distribucion',
    parametro: 'cloro',
    condicion: 'bajo',
    etiqueta: 'Adicionar 1 L de hipoclorito de sodio en cada tanque',
    detalle: 'Aplicable cuando el cloro residual en red es inferior a 0,5 mgCl/L.',
    prioridad: 'alta',
  },
  {
    id: 'red_cloro_bajar_bomba',
    punto: 'red_distribucion',
    parametro: 'cloro',
    condicion: 'alto',
    etiqueta: 'Bajar % de capacidad de la bomba dosificadora (mín. 15%)',
    detalle: 'Aplicable cuando el cloro supera 1,5 mgCl/L (revisar si supera límite tabla 1,0 mgCl/L). Límite inferior bomba: 15%.',
    prioridad: 'alta',
  },
  {
    id: 'red_cloro_verificar_1h',
    punto: 'red_distribucion',
    parametro: 'cloro',
    etiqueta: 'Verificar parámetro 1 hora después del hallazgo³',
    detalle: 'Seguimiento obligatorio de residual de cloro en red de distribución.',
    requiereSeguimientoMin: 60,
    prioridad: 'alta',
  },
  {
    id: 'red_turb_verificar_tanques',
    punto: 'red_distribucion',
    parametro: 'turb',
    etiqueta: 'Verificar calidad del agua en tanques',
    detalle: 'Determinar si la desviación (> 2 NTU) se origina en tanques o en la red.',
    prioridad: 'alta',
  },
  {
    id: 'red_turb_lavar_tuberias',
    punto: 'red_distribucion',
    parametro: 'turb',
    etiqueta: 'Programar lavado de tuberías (falla en red)',
    detalle: 'Si el agua en tanques cumple norma, programar lavado de red de distribución.',
    prioridad: 'alta',
  },
  {
    id: 'red_turb_corregir_tanques',
    punto: 'red_distribucion',
    parametro: 'turb',
    etiqueta: 'Corregir turbiedad en tanques y muestrear cada hora',
    detalle: 'Si la desviación proviene de tanques, tomar muestras cada hora para verificar eficiencia.',
    requiereSeguimientoMin: 60,
    prioridad: 'alta',
  },
  {
    id: 'red_turb_drenaje_completo',
    punto: 'red_distribucion',
    parametro: 'turb',
    etiqueta: 'Drenaje completo de la red y nuevo bombeo',
    detalle: 'Si fue necesario desocupar tanques, abrir todas las llaves hasta vaciar e iniciar bombeo con agua apta.',
    prioridad: 'alta',
  },

  // pH (Res. 2115 de 2007 - acciones generales complementarias)
  {
    id: 'gen_ph_verificar_equipo',
    punto: 'general',
    parametro: 'ph',
    etiqueta: 'Verificar calibración de pH-metro y repetir medición',
    detalle: 'Complementario Res. 2115 de 2007 (rango 6,5 – 9,0). Confirmar lectura antes de ajustar proceso.',
    prioridad: 'media',
  },
  {
    id: 'gen_ph_ajustar_dosis',
    punto: 'general',
    parametro: 'ph',
    etiqueta: 'Ajustar dosificación química / verificar alcalinidad',
    detalle: 'Revisar efecto del coagulante y notificar al supervisor de calidad.',
    prioridad: 'alta',
  },
];

export function obtenerOpcionesCorreccion(
  puntoClave: string,
  parametro: TipoParametroEvaluado,
  valorNumerico: number
): OpcionCorreccion[] {
  const esTanque = puntoClave === 'tanque1' || puntoClave === 'tanque2';

  return CATALOGO_CORRECCIONES_PIP.filter((op) => {
    if (op.parametro !== parametro) return false;
    if (op.punto === 'general') return true;
    if (esTanque && op.punto === 'tanques') {
      if (parametro === 'cloro') {
        if (valorNumerico < 0.5) return op.condicion === 'bajo';
        if (valorNumerico > 1.5) return op.condicion === 'alto';
        return true;
      }
      if (parametro === 'turb') {
        if (valorNumerico > 5) return op.condicion === 'critica' || op.condicion === 'media';
        if (valorNumerico > 2) return op.condicion === 'media' || op.condicion === 'leve';
        return op.condicion === 'leve';
      }
      return true;
    }
    if (op.punto !== puntoClave) return false;
    if (puntoClave === 'red_distribucion' && parametro === 'cloro') {
      if (valorNumerico < 0.5) return op.condicion === 'bajo' || !op.condicion;
      if (valorNumerico > 1.0) return op.condicion === 'alto' || !op.condicion;
    }
    return true;
  });
}

export function evaluarCampo(
  campo: CampoDefinicion,
  valor: unknown
): ResultadoEvaluacion | null {
  if (!campo.tipo || valor === undefined || valor === null || valor === '') return null;
  const num = typeof valor === 'number' ? valor : parseFloat(String(valor));
  if (Number.isNaN(num)) return null;

  const punto = campo.punto ? MAPA_PUNTOS[campo.punto] : undefined;

  if (campo.tipo === 'turb') {
    const limite = campo.turbLimite ?? punto?.turbLimite ?? null;
    if (limite === null) return null;
    const precaucion = punto?.turbPrecaucion ?? null;
    const limiteTexto = `< ${limite} NTU`;

    if (num < limite) {
      if (precaucion !== null && num >= precaucion && (campo.punto === 'salida_ptap' || campo.punto === 'tanque1' || campo.punto === 'tanque2')) {
        return {
          texto: 'Precaución (cerca al límite)',
          clase: 'ambar',
          limiteTexto,
          condicion: 'cercano_limite',
        };
      }
      return { texto: 'Dentro de norma', clase: 'verde', limiteTexto };
    }
    if ((campo.punto === 'tanque1' || campo.punto === 'tanque2') && num > 5) {
      return {
        texto: 'Crítico (> 5 NTU · Desocupar)',
        clase: 'rojo',
        limiteTexto,
        condicion: 'critica',
      };
    }
    if ((campo.punto === 'tanque1' || campo.punto === 'tanque2') && num > 2) {
      return {
        texto: 'Fuera de norma (> 2 NTU · Suspender E/S)',
        clase: 'rojo',
        limiteTexto,
        condicion: 'media',
      };
    }
    return {
      texto: 'Fuera de norma',
      clase: 'rojo',
      limiteTexto,
      condicion: 'excede',
    };
  }

  if (campo.tipo === 'color') {
    const limite = campo.colorLimite ?? punto?.colorLimite ?? 15;
    const limiteTexto = `< ${limite} UPC`;
    if (num < limite) {
      return { texto: 'Dentro de norma', clase: 'verde', limiteTexto };
    }
    return { texto: 'Fuera de norma', clase: 'rojo', limiteTexto };
  }

  if (campo.tipo === 'dureza') {
    const limite = campo.durezaLimite ?? punto?.durezaLimite ?? 300;
    const limiteTexto = `< ${limite} mg/L`;
    if (num < limite) {
      return { texto: 'Dentro de norma', clase: 'verde', limiteTexto };
    }
    return { texto: 'Fuera de norma', clase: 'rojo', limiteTexto };
  }

  if (campo.tipo === 'ph') {
    const limiteTexto = '6,5 – 9,0 (Res. 2115)';
    if (num >= 6.5 && num <= 9.0) {
      return { texto: 'Dentro de norma', clase: 'verde', limiteTexto };
    }
    if (num >= 6.0 && num <= 9.5) {
      return { texto: 'Precaución', clase: 'ambar', limiteTexto };
    }
    return { texto: 'Fuera de norma', clase: 'rojo', limiteTexto };
  }

  if (campo.tipo === 'cloro') {
    const min = campo.cloroMin ?? punto?.cloroMin ?? 0.5;
    const max = campo.cloroMax ?? punto?.cloroMax ?? 1.5;
    const accionMax = campo.cloroAccionMax ?? punto?.cloroAccionMax ?? 1.5;
    const limiteTexto = `${min} – ${max} mgCl/L`;

    if (num >= min && num <= max) {
      return { texto: 'Dentro de norma', clase: 'verde', limiteTexto };
    }
    if (campo.punto === 'red_distribucion' && num > max && num <= accionMax) {
      return {
        texto: `Precaución (> ${max} · acc. > ${accionMax})`,
        clase: 'ambar',
        limiteTexto,
        condicion: 'alto_leve',
      };
    }
    if (num < min) {
      return {
        texto: 'Bajo límite (< 0,5 mgCl/L)',
        clase: 'rojo',
        limiteTexto,
        condicion: 'bajo',
      };
    }
    return {
      texto: `Sobre límite (> ${accionMax} mgCl/L)`,
      clase: 'rojo',
      limiteTexto,
      condicion: 'alto',
    };
  }

  return null;
}

export function obtenerDesviaciones(
  valores: Record<string, unknown>,
  incluirPrecaucion = false
): DesviacionDetectada[] {
  const lista: DesviacionDetectada[] = [];

  CAMPOS_PUNTOS.forEach((c) => {
    if (!c.tipo || !c.punto) return;
    const raw = valores[c.id];
    if (raw === undefined || raw === null || raw === '') return;
    const res = evaluarCampo(c, raw);
    if (!res) return;
    if (res.clase === 'verde') return;
    if (res.clase === 'ambar' && !incluirPrecaucion) return;

    const num = parseFloat(String(raw));
    const punto = MAPA_PUNTOS[c.punto];
    const opciones = obtenerOpcionesCorreccion(c.punto, c.tipo, num);
    const seguimientoMinutos = opciones.reduce<number | undefined>(
      (acc, op) => (op.requiereSeguimientoMin ? Math.min(acc ?? 9999, op.requiereSeguimientoMin) : acc),
      undefined
    );

    lista.push({
      campoId: c.id,
      puntoClave: c.punto,
      puntoEtiqueta: punto?.etiqueta ?? c.punto,
      parametroTipo: c.tipo,
      label: c.label,
      valor: String(raw),
      valorNumerico: num,
      limiteTexto: res.limiteTexto,
      clase: res.clase,
      condicionTexto: res.texto,
      seguimientoMinutos,
      opcionesSugeridas: opciones,
    });
  });

  return lista;
}

export function peorEstado(registro: Record<string, unknown>): EstadoRegistro {
  let hayAlerta = false;
  for (const c of CAMPOS_PUNTOS) {
    if (!c.tipo) continue;
    const r = evaluarCampo(c, registro[c.id]);
    if (!r) continue;
    if (r.clase === 'rojo') return 'critico';
    if (r.clase === 'ambar') hayAlerta = true;
  }
  return hayAlerta ? 'alerta' : 'ok';
}

export function tieneCorreccionRegistrada(registro: RegistroPTAP): boolean {
  if (Array.isArray(registro.acciones_correctivas) && registro.acciones_correctivas.length > 0) {
    return registro.acciones_correctivas.some(
      (a) => a.accionesIds.length > 0 || Boolean(a.notaAdicional?.trim())
    );
  }
  return Boolean(registro.correccion_fuera_norma && registro.correccion_fuera_norma.trim() !== '');
}

export function formatearAccionCorrectiva(accion: AccionCorrectivaRegistrada): string {
  const presets = accion.accionesEtiquetas.filter(Boolean).join('; ');
  const personalizada = accion.notaAdicional?.trim() || '';
  if (presets && personalizada) return `${presets} — ${personalizada}`;
  if (personalizada) return personalizada;
  return presets;
}

export function generarAlertasDeRegistro(
  registro: RegistroPTAP,
  incluirPrecaucion = true
): AlertaSupervisor[] {
  const desviaciones = obtenerDesviaciones(registro, incluirPrecaucion);
  const accionesPorCampo = new Map(
    (registro.acciones_correctivas ?? []).map((a) => [a.campoId, a])
  );

  const turnoInfo = `Turno ${registro.turno_numero || '-'} (${registro.turno_duracion || '8 horas'}) · ${registro.horario_programado || ''}`.trim();

  return desviaciones.map((d) => {
    const corr = accionesPorCampo.get(d.campoId);
    const fechaBase = new Date(registro.fechaISO).getTime();
    const verifMin = corr?.requiereVerificacionMin ?? d.seguimientoMinutos;
    const accionesAplicadas = [
      ...(corr?.accionesEtiquetas ?? []),
      ...(corr?.notaAdicional?.trim() ? [corr.notaAdicional.trim()] : []),
    ];
    return {
      id: `alt_${registro.id}_${d.campoId}`,
      registroId: registro.id,
      fechaISO: registro.fechaISO,
      campoId: d.campoId,
      puntoClave: d.puntoClave,
      puntoEtiqueta: d.puntoEtiqueta,
      parametroLabel: d.label,
      valor: d.valor,
      limiteTexto: d.limiteTexto,
      severidad: d.clase === 'rojo' ? 'critica' : 'precaucion',
      estado: 'activa',
      responsableTurno: registro.responsable_turno || 'No registrado',
      turnoInfo,
      accionesAplicadas,
      verificacionRequeridaMin: verifMin,
      verificacionVenceISO: verifMin
        ? new Date(fechaBase + verifMin * 60_000).toISOString()
        : undefined,
      es_demo: registro.es_demo,
    };
  });
}

export function calcularCumplimiento(registros: RegistroPTAP[]) {
  let evaluacionesTotales = 0;
  let dentroNorma = 0;
  let precaucion = 0;
  let fueraNorma = 0;

  registros.forEach((r) => {
    CAMPOS_PUNTOS.forEach((c) => {
      if (!c.tipo) return;
      const val = r[c.id];
      if (val === undefined || val === null || val === '') return;
      const ev = evaluarCampo(c, val);
      if (!ev) return;
      evaluacionesTotales += 1;
      if (ev.clase === 'verde') dentroNorma += 1;
      else if (ev.clase === 'ambar') precaucion += 1;
      else fueraNorma += 1;
    });
  });

  const porcentaje =
    evaluacionesTotales > 0 ? (dentroNorma / evaluacionesTotales) * 100 : 100;

  return {
    evaluacionesTotales,
    dentroNorma,
    precaucion,
    fueraNorma,
    porcentaje,
  };
}

export function aFechaLocal(texto: string): Date {
  return new Date(`${texto}T00:00:00`);
}

export function textoFechaLocal(fecha: Date): string {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function inicioDeSemana(fecha: Date): Date {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const diasDesdeLunes = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diasDesdeLunes);
  return d;
}

export function formatearFecha(iso: string): string {
  return new Date(iso).toLocaleString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatearFechaCorta(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: '2-digit',
  });
}

export function formatearHora(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function calcularHorarioActual(fecha: Date): string {
  const minutosAhora = fecha.getHours() * 60 + fecha.getMinutes();
  let actual = HORARIOS_PROGRAMADOS[0];
  HORARIOS_PROGRAMADOS.forEach((h) => {
    const [hh, mm] = h.split(':').map(Number);
    if (hh * 60 + mm <= minutosAhora) actual = h;
  });
  return actual;
}

export async function hashCodigoAcceso(codigo: string): Promise<string> {
  const data = new TextEncoder().encode(codigo.trim());
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function obtenerValorLimiteNumerico(campo: CampoDefinicion): {
  min?: number;
  max?: number;
} {
  const punto = campo.punto ? MAPA_PUNTOS[campo.punto] : undefined;
  if (campo.tipo === 'turb') return { max: campo.turbLimite ?? punto?.turbLimite ?? undefined };
  if (campo.tipo === 'color') return { max: campo.colorLimite ?? punto?.colorLimite ?? undefined };
  if (campo.tipo === 'dureza') return { max: campo.durezaLimite ?? punto?.durezaLimite ?? undefined };
  if (campo.tipo === 'ph') return { min: 6.5, max: 9.0 };
  if (campo.tipo === 'cloro') {
    return {
      min: campo.cloroMin ?? punto?.cloroMin ?? 0.5,
      max: campo.cloroMax ?? punto?.cloroMax ?? 1.5,
    };
  }
  return {};
}
