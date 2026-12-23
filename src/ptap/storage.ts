import { generarAlertasDeRegistro } from './constants';
import type {
  AlertaSupervisor,
  ConfigAlertas,
  MantenimientoItem,
  RegistroPTAP,
} from './types';

const KEYS = {
  registros: 'sanmarino_ptap_registros_v2',
  alertas: 'sanmarino_ptap_alertas_v2',
  mantenimientos: 'sanmarino_ptap_mantenimientos_v2',
  codigoHash: 'sanmarino_ptap_codigo_hash_v2',
  configAlertas: 'sanmarino_ptap_config_alertas_v2',
  ultimoResponsable: 'ptap_ultimo_responsable',
};

export const DEFAULT_CONFIG_ALERTAS: ConfigAlertas = {
  notificacionesNavegador: false,
  sonidoAlerta: true,
  notificarPrecaucion: true,
  supervisores: [
    {
      id: 'sup_1',
      nombre: 'Supervisor Ambiental y Calidad',
      cargo: 'Coordinador PTAP',
      correo: 'auxambiental5@gmail.com',
      telefono: '',
      activo: true,
    },
  ],
};

function leerJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function escribirJSON(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export interface SnapshotPTAP {
  registros: RegistroPTAP[];
  alertas: AlertaSupervisor[];
  mantenimientos: MantenimientoItem[];
  codigoHash: string | null;
  configAlertas: ConfigAlertas;
}

export function cargarSnapshotLocal(): SnapshotPTAP {
  return {
    registros: leerJSON<RegistroPTAP[]>(KEYS.registros, []),
    alertas: leerJSON<AlertaSupervisor[]>(KEYS.alertas, []),
    mantenimientos: leerJSON<MantenimientoItem[]>(KEYS.mantenimientos, []),
    codigoHash: localStorage.getItem(KEYS.codigoHash),
    configAlertas: leerJSON<ConfigAlertas>(KEYS.configAlertas, DEFAULT_CONFIG_ALERTAS),
  };
}

export function guardarRegistrosLocal(registros: RegistroPTAP[]): void {
  escribirJSON(KEYS.registros, registros);
}

export function guardarAlertasLocal(alertas: AlertaSupervisor[]): void {
  escribirJSON(KEYS.alertas, alertas);
}

export function guardarMantenimientosLocal(items: MantenimientoItem[]): void {
  escribirJSON(KEYS.mantenimientos, items);
}

export function guardarCodigoHashLocal(hash: string): void {
  localStorage.setItem(KEYS.codigoHash, hash);
}

export function guardarConfigAlertasLocal(config: ConfigAlertas): void {
  escribirJSON(KEYS.configAlertas, config);
}

export function leerUltimoResponsable(): string {
  try {
    return localStorage.getItem(KEYS.ultimoResponsable) || '';
  } catch {
    return '';
  }
}

export function guardarUltimoResponsable(nombre: string): void {
  try {
    if (nombre.trim()) {
      localStorage.setItem(KEYS.ultimoResponsable, nombre.trim());
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Reproduce un aviso sonoro breve usando Web Audio API cuando ocurre una alerta crítica.
 */
export function reproducirSonidoAlerta(severidad: 'critica' | 'precaucion' = 'critica'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = severidad === 'critica' ? 880 : 587;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // ignore autoplay restriction
  }
}

/**
 * Dispara notificación nativa del navegador si el usuario otorgó permiso.
 */
export function enviarNotificacionNavegador(titulo: string, cuerpo: string): void {
  try {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      new Notification(titulo, {
        body: cuerpo,
        tag: `ptap-${Date.now()}`,
      });
    }
  } catch {
    // ignore notification errors in sandboxed iframes
  }
}

/**
 * Genera un escenario de prueba de 14 días bajo demanda (únicamente cuando el usuario
 * pulsa explícitamente el botón de demostración) para validar gráficos, filtros,
 * alertas y exportación Excel con gráficos incrustados.
 */
export function generarEscenarioDemostracion(): {
  registros: RegistroPTAP[];
  alertas: AlertaSupervisor[];
  mantenimientos: MantenimientoItem[];
} {
  const ahora = Date.now();
  const registros: RegistroPTAP[] = [];
  const operadores = ['Carlos Méndez', 'Laura Rojas', 'Julián Torres', 'Marta Sánchez'];
  const horarios = ['06:00', '14:00', '22:00'];

  let totalSalida = 14200;
  let totalConsumo = 12850;

  for (let dia = 13; dia >= 0; dia--) {
    for (let hIdx = 0; hIdx < horarios.length; hIdx++) {
      const fecha = new Date(ahora - dia * 86_400_000);
      const [hh, mm] = horarios[hIdx].split(':').map(Number);
      fecha.setHours(hh, mm, 0, 0);

      const id = `demo_${dia}_${hIdx}`;
      const resp = operadores[(dia + hIdx) % operadores.length];
      const deltaProd = 38 + Math.round(Math.sin(dia + hIdx) * 8 + (dia % 3) * 4);
      const deltaCons = 33 + Math.round(Math.cos(dia + hIdx) * 6 + (hIdx % 2) * 3);
      totalSalida += deltaProd;
      totalConsumo += deltaCons;

      // Inyectar desviaciones realistas en días específicos para probar flujo de correcciones y alertas
      const eventoLluvia = dia === 9 && hIdx === 1;
      const eventoCloroBajo = dia === 5 && hIdx === 0;
      const eventoTurbTanque = dia === 2 && hIdx === 2;
      const eventoRedReciente = dia === 0 && hIdx === 0;
      const eventoCloroAlto = dia === 7 && hIdx === 1;

      const reg: RegistroPTAP = {
        id,
        fechaISO: fecha.toISOString(),
        es_demo: true,
        responsable_turno: resp,
        turno_duracion: '8 horas',
        turno_numero: String(hIdx + 1),
        horario_programado: horarios[hIdx],
        hora_registro: `${String(hh).padStart(2, '0')}:${String(mm + 8).padStart(2, '0')}`,
        estado_dato: 'Dato tomado',
        caudal_bocatoma: (6.4 + Math.sin(dia) * 0.6).toFixed(2),

        // Agua Cruda
        agua_cruda_temp: (18.4 + Math.sin(hIdx) * 1.1).toFixed(1),
        agua_cruda_ph: (7.2 + Math.cos(dia) * 0.18).toFixed(2),
        agua_cruda_turb: eventoLluvia ? '1145' : String(Math.round(85 + Math.abs(Math.sin(dia * 1.4)) * 240)),
        agua_cruda_color: eventoLluvia ? '1080' : String(Math.round(120 + Math.abs(Math.cos(dia)) * 180)),
        agua_cruda_dureza: String(Math.round(145 + Math.sin(dia * 0.7) * 40)),
        agua_cruda_od: (6.9 + Math.cos(hIdx) * 0.3).toFixed(2),

        // Sedimentadores
        sedimentadores_temp: (18.6 + Math.sin(hIdx) * 1.0).toFixed(1),
        sedimentadores_ph: (7.1 + Math.sin(dia * 0.5) * 0.15).toFixed(2),
        sedimentadores_turb: eventoLluvia ? '6.4' : (2.6 + Math.abs(Math.sin(dia + hIdx)) * 1.4).toFixed(2),
        sedimentadores_color: String(Math.round(7 + Math.abs(Math.sin(dia)) * 5)),

        // Salida PTAP
        salida_ptap_temp: (18.8 + Math.sin(hIdx) * 0.9).toFixed(1),
        salida_ptap_ph: (7.15 + Math.cos(dia * 0.8) * 0.12).toFixed(2),
        salida_ptap_turb: eventoTurbTanque ? '1.38' : (0.28 + Math.abs(Math.sin(dia * 0.9 + hIdx)) * 0.36).toFixed(2),
        salida_ptap_color: String(Math.round(4 + Math.abs(Math.cos(dia)) * 6)),

        // Tanque 1
        tanque1_temp: (19.0 + Math.sin(hIdx) * 0.8).toFixed(1),
        tanque1_ph: (7.22 + Math.sin(dia * 0.6) * 0.1).toFixed(2),
        tanque1_turb: eventoTurbTanque ? '2.35' : (0.42 + Math.abs(Math.cos(dia + hIdx)) * 0.45).toFixed(2),
        tanque1_cloro: eventoCloroBajo ? '0.32' : eventoCloroAlto ? '1.78' : (0.95 + Math.sin(dia + hIdx) * 0.28).toFixed(2),

        // Tanque 2
        tanque2_temp: (19.1 + Math.sin(hIdx) * 0.8).toFixed(1),
        tanque2_ph: (7.2 + Math.cos(dia * 0.6) * 0.1).toFixed(2),
        tanque2_turb: (0.45 + Math.abs(Math.sin(dia * 1.1 + hIdx)) * 0.42).toFixed(2),
        tanque2_cloro: eventoCloroBajo ? '0.41' : (1.02 + Math.cos(dia + hIdx) * 0.24).toFixed(2),

        // Red de distribución
        red_distribucion_temp: (19.4 + Math.sin(hIdx) * 0.7).toFixed(1),
        red_distribucion_ph: (7.18 + Math.sin(dia * 0.5) * 0.12).toFixed(2),
        red_distribucion_turb: eventoRedReciente ? '2.18' : (0.55 + Math.abs(Math.sin(dia * 0.8 + hIdx)) * 0.6).toFixed(2),
        red_distribucion_cloro: eventoRedReciente ? '0.38' : (0.76 + Math.sin(dia + hIdx) * 0.16).toFixed(2),

        // Dosificación y flujos
        bomba_precloracion: '32',
        dosif_precloracion: '1.8',
        bomba_cloro: eventoCloroAlto ? '28' : eventoCloroBajo ? '45' : '35',
        dosif_cloro: eventoCloroAlto ? '1.2' : '2.1',
        bomba_coag: eventoLluvia ? '68' : '42',
        dosif_coag: eventoLluvia ? '24.5' : '14.0',
        bomba_floc: '30',
        dosif_floc: '0.8',
        bomba_floc_sed1: '25',
        caudal_salida: '5.8',
        totalizador_salida: String(totalSalida),
        totalizador_consumo: String(totalConsumo),
        agua_tratada_calculada: String(deltaProd),
        consumo_calculado: String(deltaCons),
        nivel_tanque1_pct: eventoTurbTanque ? '45' : '72',
        nivel_tanque2_pct: '68',
        fecha_calibracion: dia === 7 ? fecha.toISOString().slice(0, 10) : '',
      };

      const acciones = [];
      if (eventoLluvia) {
        acciones.push(
          {
            campoId: 'agua_cruda_turb',
            puntoClave: 'agua_cruda',
            parametroLabel: 'Turbiedad Agua Cruda (NTU)',
            valorRegistrado: '1145',
            limiteTexto: '< 1000 NTU',
            clase: 'rojo' as const,
            accionesIds: ['ac_turb_suspender', 'ac_turb_monitorear'],
            accionesEtiquetas: [
              'Suspender actividades de tratamiento',
              'Monitoreo continuo hasta recuperar límite (<1000 NTU)',
            ],
            notaAdicional: 'Creciente en fuente por lluvia fuerte. Se reanudó a las 17:30.',
          },
          {
            campoId: 'sedimentadores_turb',
            puntoClave: 'sedimentadores',
            parametroLabel: 'Turbiedad Sedimentadores (NTU)',
            valorRegistrado: '6.4',
            limiteTexto: '< 5 NTU',
            clase: 'rojo' as const,
            accionesIds: ['sed_turb_jarras', 'sed_turb_retrolavado'],
            accionesEtiquetas: [
              'Ensayo de jarras y ajuste inmediato de dosis química',
              'Retrolavado en filtros posterior al ajuste',
            ],
          }
        );
        reg.correccion_fuera_norma =
          'Suspensión temporal de tratamiento por creciente; ensayo de jarras y retrolavado de filtros.';
      }
      if (eventoCloroBajo) {
        acciones.push(
          {
            campoId: 'tanque1_cloro',
            puntoClave: 'tanque1',
            parametroLabel: 'Cloro Residual Tanque 1 (mgCl/L)',
            valorRegistrado: '0.32',
            limiteTexto: '0.5 – 1.5 mgCl/L',
            clase: 'rojo' as const,
            accionesIds: ['tq_cloro_adicionar'],
            accionesEtiquetas: ['Adicionar 1 L de hipoclorito de sodio en cada tanque'],
          }
        );
        reg.correccion_fuera_norma = 'Adición de 1 L de hipoclorito de sodio en cada tanque.';
      }
      if (eventoCloroAlto) {
        acciones.push({
          campoId: 'tanque1_cloro',
          puntoClave: 'tanque1',
          parametroLabel: 'Cloro Residual Tanque 1 (mgCl/L)',
          valorRegistrado: '1.78',
          limiteTexto: '0.5 – 1.5 mgCl/L',
          clase: 'rojo' as const,
          accionesIds: ['tq_cloro_bajar_bomba'],
          accionesEtiquetas: ['Bajar % de capacidad de la bomba dosificadora (mín. 15%)'],
        });
        reg.correccion_fuera_norma = 'Reducción de bombeo de dosificadora al 28%.';
      }
      if (eventoTurbTanque) {
        acciones.push({
          campoId: 'tanque1_turb',
          puntoClave: 'tanque1',
          parametroLabel: 'Turbiedad Tanque 1 (NTU)',
          valorRegistrado: '2.35',
          limiteTexto: '< 1.5 NTU',
          clase: 'rojo' as const,
          accionesIds: ['tq_turb_suspender_io', 'tq_turb_repetir_30min'],
          accionesEtiquetas: [
            'Suspender salida e ingreso de agua tratada al tanque',
            'Nivel > 20%: repetir muestra a los 30 min (salida/ingreso suspendido)²',
          ],
          nivelTanquePct: '45',
          requiereVerificacionMin: 30,
        });
        reg.correccion_fuera_norma = 'Salida/ingreso suspendido en Tanque 1 (nivel 45%). Re-muestreo 30 min.';
      }
      if (eventoRedReciente) {
        acciones.push({
          campoId: 'red_distribucion_turb',
          puntoClave: 'red_distribucion',
          parametroLabel: 'Turbiedad Red Distribución (NTU)',
          valorRegistrado: '2.18',
          limiteTexto: '< 2 NTU',
          clase: 'rojo' as const,
          accionesIds: ['red_turb_verificar_tanques', 'red_turb_lavar_tuberias'],
          accionesEtiquetas: [
            'Verificar calidad del agua en tanques',
            'Programar lavado de tuberías (falla en red)',
          ],
          requiereVerificacionMin: 60,
        });
        reg.correccion_fuera_norma = 'Se verifica tanques conformes; se programa lavado de tubería en red.';
      }

      if (acciones.length > 0) {
        reg.acciones_correctivas = acciones;
      }

      registros.push(reg);
    }
  }

  const alertasGeneradas: AlertaSupervisor[] = [];
  registros.forEach((r) => {
    const nuevas = generarAlertasDeRegistro(r, false);
    nuevas.forEach((a) => {
      const antiguedadDias = (ahora - new Date(a.fechaISO).getTime()) / 86_400_000;
      if (antiguedadDias > 4) {
        a.estado = 'atendida';
        a.supervisorNombre = 'Supervisor Ambiental y Calidad';
        a.notaSupervisor = 'Verificado dentro de norma en el turno siguiente.';
        a.atendidaISO = new Date(new Date(a.fechaISO).getTime() + 7200_000).toISOString();
      } else if (antiguedadDias > 1.5) {
        a.estado = 'en_seguimiento';
        a.supervisorNombre = 'Supervisor Ambiental y Calidad';
        a.notaSupervisor = 'Pendiente confirmar resultado de re-muestreo.';
      }
      alertasGeneradas.push(a);
    });
  });

  const mantenimientos: MantenimientoItem[] = [
    {
      id: 'mant_demo_1',
      fecha: new Date(ahora - 6 * 86_400_000).toISOString().slice(0, 10),
      fechaISO: new Date(ahora - 6 * 86_400_000).toISOString(),
      categoria: 'Calibración / Verificación',
      equipo_area: 'Turbidímetro y pH-metro',
      responsable: 'Laura Rojas',
      descripcion: 'Calibración semanal con patrones certificados (0.02, 20, 100 NTU y buffers pH 4, 7, 10).',
    },
    {
      id: 'mant_demo_2',
      fecha: new Date(ahora - 9 * 86_400_000).toISOString().slice(0, 10),
      fechaISO: new Date(ahora - 9 * 86_400_000).toISOString(),
      categoria: 'Ensayo de jarras',
      equipo_area: 'Sedimentadores',
      responsable: 'Carlos Méndez',
      descripcion: 'Ajuste de dosis óptima de coagulante tras aumento de turbiedad en agua cruda por lluvias.',
    },
  ];

  return { registros, alertas: alertasGeneradas, mantenimientos };
}
