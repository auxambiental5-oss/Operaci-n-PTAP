export type VistaApp =
  | 'dashboard'
  | 'registro'
  | 'historial'
  | 'alertas'
  | 'exportacion'
  | 'mantenimientos';

export type TipoParametroEvaluado = 'turb' | 'ph' | 'cloro' | 'color' | 'dureza';

export type ClaseCumplimiento = 'verde' | 'ambar' | 'rojo';

export type EstadoRegistro = 'ok' | 'alerta' | 'critico';

export type SeveridadAlerta = 'critica' | 'precaucion';

export type EstadoAlerta = 'activa' | 'en_seguimiento' | 'atendida';

export interface PuntoMuestreo {
  clave: string;
  etiqueta: string;
  etiquetaCorta: string;
  cloro: boolean;
  od?: boolean;
  color?: boolean;
  dureza?: boolean;
  turbLimite: number | null;
  turbLimiteNota?: string;
  turbPrecaucion?: number | null;
  cloroMin?: number;
  cloroMax?: number;
  cloroAccionMax?: number;
  colorLimite?: number;
  durezaLimite?: number;
}

export interface CampoDefinicion {
  id: string;
  label: string;
  labelCorto?: string;
  punto?: string;
  unidad?: string;
  tipo?: TipoParametroEvaluado;
  turbLimite?: number | null;
  colorLimite?: number;
  durezaLimite?: number;
  cloroMin?: number;
  cloroMax?: number;
  cloroAccionMax?: number;
  placeholder?: string;
  step?: string;
}

export interface ResultadoEvaluacion {
  texto: string;
  clase: ClaseCumplimiento;
  limiteTexto: string;
  condicion?: string;
}

export interface OpcionCorreccion {
  id: string;
  punto: string;
  parametro: TipoParametroEvaluado;
  etiqueta: string;
  detalle: string;
  condicion?: string;
  requiereSeguimientoMin?: number;
  requiereNivelTanque?: boolean;
  prioridad: 'alta' | 'media';
}

export interface DesviacionDetectada {
  campoId: string;
  puntoClave: string;
  puntoEtiqueta: string;
  parametroTipo: TipoParametroEvaluado;
  label: string;
  valor: string;
  valorNumerico: number;
  limiteTexto: string;
  clase: ClaseCumplimiento;
  condicionTexto: string;
  seguimientoMinutos?: number;
  opcionesSugeridas: OpcionCorreccion[];
}

export interface AccionCorrectivaRegistrada {
  campoId: string;
  puntoClave: string;
  parametroLabel: string;
  valorRegistrado: string;
  limiteTexto: string;
  clase: ClaseCumplimiento;
  accionesIds: string[];
  accionesEtiquetas: string[];
  notaAdicional?: string;
  nivelTanquePct?: string;
  requiereVerificacionMin?: number;
  verificacionCumplida?: boolean;
  verificacionHoraISO?: string;
}

export interface RegistroPTAP {
  id: string;
  fechaISO: string;
  responsable_turno?: string;
  turno_duracion?: string;
  turno_numero?: string;
  horario_programado?: string;
  hora_registro?: string;
  estado_dato?: string;
  motivo_no_tomado?: string;
  caudal_bocatoma?: string;
  bomba_precloracion?: string;
  dosif_precloracion?: string;
  bomba_cloro?: string;
  dosif_cloro?: string;
  bomba_coag?: string;
  dosif_coag?: string;
  bomba_floc?: string;
  dosif_floc?: string;
  bomba_floc_sed1?: string;
  caudal_salida?: string;
  totalizador_salida?: string;
  totalizador_consumo?: string;
  consumo_calculado?: string;
  agua_tratada_calculada?: string;
  fecha_calibracion?: string;
  correccion_fuera_norma?: string;
  acciones_correctivas?: AccionCorrectivaRegistrada[];
  hora_arranque_tratamiento?: string;
  hora_finalizacion_tratamiento?: string;
  motivo_parada?: string;
  equipos_falla?: string;
  detalle_falla_equipos?: string;
  observacion_general?: string;
  nivel_tanque1_pct?: string;
  nivel_tanque2_pct?: string;
  es_demo?: boolean;
  [key: string]: unknown;
}

export interface AlertaSupervisor {
  id: string;
  registroId: string;
  fechaISO: string;
  campoId: string;
  puntoClave: string;
  puntoEtiqueta: string;
  parametroLabel: string;
  valor: string;
  limiteTexto: string;
  severidad: SeveridadAlerta;
  estado: EstadoAlerta;
  responsableTurno: string;
  turnoInfo: string;
  accionesAplicadas: string[];
  verificacionRequeridaMin?: number;
  verificacionVenceISO?: string;
  supervisorNombre?: string;
  notaSupervisor?: string;
  atendidaISO?: string;
  es_demo?: boolean;
}

export interface MantenimientoItem {
  id: string;
  fecha: string;
  fechaISO: string;
  categoria: string;
  equipo_area: string;
  responsable: string;
  descripcion: string;
  tipo_doc?: string;
}

export interface ContactoSupervisor {
  id: string;
  nombre: string;
  cargo: string;
  correo: string;
  telefono: string;
  activo: boolean;
}

export interface ConfigAlertas {
  notificacionesNavegador: boolean;
  sonidoAlerta: boolean;
  notificarPrecaucion: boolean;
  supervisores: ContactoSupervisor[];
}

export interface FiltrosHistorial {
  busqueda: string;
  fechaDesde: string;
  fechaHasta: string;
  turno: string;
  responsable: string;
  punto: string;
  estado: 'todos' | EstadoRegistro;
  estadoCorreccion: 'todos' | 'con_correccion' | 'sin_correccion' | 'pendiente';
  soloDesviaciones: boolean;
  parametroCritico: string;
}
