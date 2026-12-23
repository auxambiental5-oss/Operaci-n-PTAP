import { getApps, initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { DEFAULT_CONFIG_ALERTAS } from './storage';
import type {
  AlertaSupervisor,
  ConfigAlertas,
  MantenimientoItem,
  RegistroPTAP,
} from './types';

/**
 * Configuración del proyecto Firebase existente (operacion-ptap)
 * Permite sobrescribir mediante variables VITE_FIREBASE_* en Netlify si se requiere.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyD0cZas_ZYsH_C4Ir4QdBZm8F_7iLv1xIs',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'operacion-ptap.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'operacion-ptap',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'operacion-ptap.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '614194550451',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID || '1:614194550451:web:78f06114a76700a82b82c6',
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const db = getFirestore(app);
const coleccionRegistros = collection(db, 'registros_ptap');

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_COLLECTION = 'registros_ptap';

const DOC_ID_CONFIG_MANTENIMIENTO = '__config_mantenimiento__';
const DOC_ID_CONFIG_ALERTAS = '__config_alertas__';

const TIPO_MANTENIMIENTO = 'mantenimiento';
const TIPO_CONFIG_MANTENIMIENTO = 'config_mantenimiento';
const TIPO_ALERTA = 'alerta_supervisor';
const TIPO_CONFIG_ALERTAS = 'config_alertas';

/**
 * Firestore rechaza propiedades con valor `undefined`.
 * Este helper limpia recursivamente cualquier clave undefined antes de guardar.
 */
function limpiarUndefined<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => limpiarUndefined(item)) as unknown as T;
  }
  if (obj !== null && typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(obj as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = limpiarUndefined(v);
      }
    });
    return out as T;
  }
  return obj;
}

export interface DatosPTAPFirestore {
  registros: RegistroPTAP[];
  mantenimientos: MantenimientoItem[];
  alertas: AlertaSupervisor[];
  codigoHash: string | null;
  configAlertas: ConfigAlertas;
}

/**
 * Suscripción en tiempo real a la colección existente `registros_ptap`.
 * Mantiene compatibilidad total con los registros históricos, mantenimientos y código previo,
 * y agrega soporte para alertas en tiempo real y configuración de supervisores.
 */
export function suscribirDatosPTAP(
  onData: (datos: DatosPTAPFirestore) => void,
  onError: (error: Error) => void
): () => void {
  return onSnapshot(
    coleccionRegistros,
    (snapshot) => {
      const registros: RegistroPTAP[] = [];
      const mantenimientos: MantenimientoItem[] = [];
      const alertas: AlertaSupervisor[] = [];
      let codigoHash: string | null = null;
      let configAlertas: ConfigAlertas = DEFAULT_CONFIG_ALERTAS;

      snapshot.docs.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const tipo = data.tipo_doc;

        if (tipo === TIPO_MANTENIMIENTO) {
          mantenimientos.push({
            ...(data as unknown as MantenimientoItem),
            id: typeof data.id === 'string' ? data.id : d.id,
          });
        } else if (tipo === TIPO_CONFIG_MANTENIMIENTO || d.id === DOC_ID_CONFIG_MANTENIMIENTO) {
          codigoHash = typeof data.codigoHash === 'string' ? data.codigoHash : null;
        } else if (tipo === TIPO_ALERTA) {
          alertas.push({
            ...(data as unknown as AlertaSupervisor),
            id: typeof data.id === 'string' ? data.id : d.id,
          });
        } else if (tipo === TIPO_CONFIG_ALERTAS || d.id === DOC_ID_CONFIG_ALERTAS) {
          configAlertas = {
            notificacionesNavegador: Boolean(data.notificacionesNavegador),
            sonidoAlerta: data.sonidoAlerta !== false,
            notificarPrecaucion: data.notificarPrecaucion !== false,
            supervisores: Array.isArray(data.supervisores)
              ? (data.supervisores as ConfigAlertas['supervisores'])
              : DEFAULT_CONFIG_ALERTAS.supervisores,
          };
        } else {
          registros.push({
            ...(data as unknown as RegistroPTAP),
            id: typeof data.id === 'string' ? data.id : d.id,
          });
        }
      });

      onData({ registros, mantenimientos, alertas, codigoHash, configAlertas });
    },
    (err) => {
      onError(err);
    }
  );
}

export async function guardarRegistroEnFirestore(registro: RegistroPTAP): Promise<void> {
  const payload = limpiarUndefined({
    ...registro,
    id: registro.id,
  });
  await setDoc(doc(coleccionRegistros, registro.id), payload);
}

export async function eliminarRegistroEnFirestore(id: string): Promise<void> {
  await deleteDoc(doc(coleccionRegistros, id));
}

export async function guardarAlertaEnFirestore(alerta: AlertaSupervisor): Promise<void> {
  const docId = alerta.id.startsWith('alt_') ? alerta.id : `alt_${alerta.id}`;
  const payload = limpiarUndefined({
    ...alerta,
    id: docId,
    tipo_doc: TIPO_ALERTA,
  });
  await setDoc(doc(coleccionRegistros, docId), payload);
}

export async function eliminarAlertaEnFirestore(id: string): Promise<void> {
  await deleteDoc(doc(coleccionRegistros, id));
}

export async function guardarMantenimientoEnFirestore(item: MantenimientoItem): Promise<void> {
  const docId = item.id.startsWith('mant_') ? item.id : `mant_${item.id}`;
  const payload = limpiarUndefined({
    ...item,
    id: docId,
    tipo_doc: TIPO_MANTENIMIENTO,
  });
  await setDoc(doc(coleccionRegistros, docId), payload);
}

export async function eliminarMantenimientoEnFirestore(id: string): Promise<void> {
  await deleteDoc(doc(coleccionRegistros, id));
}

export async function guardarConfigCodigoMantenimiento(codigoHash: string): Promise<void> {
  await setDoc(doc(coleccionRegistros, DOC_ID_CONFIG_MANTENIMIENTO), {
    id: DOC_ID_CONFIG_MANTENIMIENTO,
    tipo_doc: TIPO_CONFIG_MANTENIMIENTO,
    fechaISO: new Date().toISOString(),
    codigoHash,
  });
}

export async function guardarConfigAlertasEnFirestore(config: ConfigAlertas): Promise<void> {
  const payload = limpiarUndefined({
    id: DOC_ID_CONFIG_ALERTAS,
    tipo_doc: TIPO_CONFIG_ALERTAS,
    fechaISO: new Date().toISOString(),
    ...config,
  });
  await setDoc(doc(coleccionRegistros, DOC_ID_CONFIG_ALERTAS), payload);
}
