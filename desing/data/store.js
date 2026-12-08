const crypto = require('crypto');

function makeId() {
  return crypto.randomBytes(12).toString('hex');
}

const empresaId1 = '65f000000000000000000001';
const empresaId2 = '65f000000000000000000002';

const userAdminId = '65f100000000000000000001';
const userOpId1 = '65f100000000000000000002';
const userOpId2 = '65f100000000000000000003';

const videoId1 = '65f200000000000000000001';
const videoId2 = '65f200000000000000000002';
const videoId3 = '65f200000000000000000003';

const qrId1 = '65f300000000000000000001';
const qrId2 = '65f300000000000000000002';
const qrId3 = '65f300000000000000000003';

const demoStore = {
  empresas: [
    {
      _id: empresaId1,
      nombre: 'Manufactura Atlas Norte S.A. de C.V.',
      rfc: 'MAN210415XY8',
      industria: 'Automotriz y Ensamble',
      plan: 'enterprise',
      activa: true,
      creado_en: new Date(Date.now() - 86400000 * 30).toISOString(),
    },
    {
      _id: empresaId2,
      nombre: 'Logística LeafGreen Industrial',
      rfc: 'LLG190822AB1',
      industria: 'Almacenamiento y Logística',
      plan: 'pro',
      activa: true,
      creado_en: new Date(Date.now() - 86400000 * 15).toISOString(),
    },
  ],
  usuarios: [
    {
      _id: userAdminId,
      nombre: 'Valeria Mendoza',
      correo: 'valeria.rrhh@atlasnorte.com',
      rol: 'admin_rrhh',
      puesto: 'Gerente de Recursos Humanos',
      area: 'Capacitación y Desarrollo',
      empresa_id: empresaId1,
      permisos: {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: true,
        eliminar_videos: true,
        generar_qr: true,
        gestionar_usuarios: true,
      },
      activo: true,
      creado_en: new Date(Date.now() - 86400000 * 25).toISOString(),
    },
    {
      _id: userOpId1,
      nombre: 'Carlos Hernández',
      correo: 'carlos.op@atlasnorte.com',
      rol: 'operador',
      puesto: 'Operador CNC Nivel II',
      area: 'Línea de Maquinado 1',
      empresa_id: empresaId1,
      permisos: {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: false,
        eliminar_videos: false,
        generar_qr: false,
        gestionar_usuarios: false,
      },
      activo: true,
      creado_en: new Date(Date.now() - 86400000 * 20).toISOString(),
    },
    {
      _id: userOpId2,
      nombre: 'Sofía Ramírez',
      correo: 'sofia.sup@atlasnorte.com',
      rol: 'supervisor',
      puesto: 'Supervisora de Seguridad Industrial',
      area: 'Prensas e Inyección',
      empresa_id: empresaId1,
      permisos: {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: false,
        eliminar_videos: false,
        generar_qr: true,
        gestionar_usuarios: false,
      },
      activo: true,
      creado_en: new Date(Date.now() - 86400000 * 12).toISOString(),
    },
  ],
  videos: [
    {
      _id: videoId1,
      titulo: 'Arranque Seguro y Calibración de Torno CNC',
      descripcion:
        'Procedimiento visual paso a paso para verificar guardas, lubricación y punto cero antes de iniciar turno.',
      categoria: 'Operación de Maquinaria',
      maquina_area: 'Torno CNC Mazak #04 - Línea 1',
      duracion_segundos: 215,
      url_video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      miniatura_url: '',
      pasos_clave: [
        'Verificar paro de emergencia y presión neumática (6 bar)',
        'Revisar nivel de refrigerante y lubricación de guías',
        'Ejecutar ciclo de homing en ejes X y Z',
        'Validar primera pieza con calibrador digital',
      ],
      empresa_id: empresaId1,
      subido_por: userAdminId,
      activo: true,
      creado_en: new Date(Date.now() - 86400000 * 10).toISOString(),
    },
    {
      _id: videoId2,
      titulo: 'Protocolo LOTO: Bloqueo y Etiquetado de Prensa',
      descripcion:
        'Microcápsula obligatoria de 4 minutos para desenergización segura antes de mantenimiento preventivo.',
      categoria: 'Seguridad Industrial',
      maquina_area: 'Prensa Hidráulica 200T - Nave B',
      duracion_segundos: 245,
      url_video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      miniatura_url: '',
      pasos_clave: [
        'Notificar al supervisor de área y detener ciclo',
        'Aislar interruptor principal y colocar candado personal',
        'Colocar etiqueta LOTO con nombre, fecha y hora',
        'Realizar prueba de energía cero antes de intervenir',
      ],
      empresa_id: empresaId1,
      subido_por: userAdminId,
      activo: true,
      creado_en: new Date(Date.now() - 86400000 * 7).toISOString(),
    },
    {
      _id: videoId3,
      titulo: 'Inspección Rápida de Montacargas Eléctrico',
      descripcion:
        'Checklist visual de 3 minutos previo al uso: batería, horquillas, torreta y frenos de servicio.',
      categoria: 'Logística y Almacén',
      maquina_area: 'Bahía de Carga 02 - Almacén Central',
      duracion_segundos: 190,
      url_video: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
      miniatura_url: '',
      pasos_clave: [
        'Revisar carga de batería y ausencia de fugas',
        'Comprobar estado de horquillas y mástil',
        'Probar claxon, luz azul de seguridad y frenos',
      ],
      empresa_id: empresaId1,
      subido_por: userAdminId,
      activo: true,
      creado_en: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
  ],
  codigos_qr: [
    {
      _id: qrId1,
      codigo: 'QR-CNC-04',
      etiqueta_ubicacion: 'Torno CNC Mazak #04 (Tablero Frontal)',
      area: 'Línea de Maquinado 1',
      video_id: videoId1,
      empresa_id: empresaId1,
      qr_data_url: '',
      escaneos_totales: 42,
      activo: true,
      creado_en: new Date(Date.now() - 86400000 * 9).toISOString(),
    },
    {
      _id: qrId2,
      codigo: 'QR-LOTO-200T',
      etiqueta_ubicacion: 'Prensa Hidráulica 200T (Gabinete Eléctrico)',
      area: 'Nave B - Prensas',
      video_id: videoId2,
      empresa_id: empresaId1,
      qr_data_url: '',
      escaneos_totales: 29,
      activo: true,
      creado_en: new Date(Date.now() - 86400000 * 6).toISOString(),
    },
    {
      _id: qrId3,
      codigo: 'QR-MONT-02',
      etiqueta_ubicacion: 'Estación de Carga Montacargas #02',
      area: 'Almacén Central',
      video_id: videoId3,
      empresa_id: empresaId1,
      qr_data_url: '',
      escaneos_totales: 18,
      activo: true,
      creado_en: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
  ],
  historial_videos_vistos: [
    {
      _id: makeId(),
      usuario_id: userOpId1,
      video_id: videoId1,
      codigo_qr_id: qrId1,
      empresa_id: empresaId1,
      progreso_porcentaje: 100,
      completado: true,
      dispositivo: 'PWA Móvil (Android)',
      visto_en: new Date(Date.now() - 3600000 * 5).toISOString(),
    },
    {
      _id: makeId(),
      usuario_id: userOpId1,
      video_id: videoId2,
      codigo_qr_id: qrId2,
      empresa_id: empresaId1,
      progreso_porcentaje: 65,
      completado: false,
      dispositivo: 'PWA Móvil (Android)',
      visto_en: new Date(Date.now() - 3600000 * 2).toISOString(),
    },
    {
      _id: makeId(),
      usuario_id: userOpId2,
      video_id: videoId2,
      codigo_qr_id: qrId2,
      empresa_id: empresaId1,
      progreso_porcentaje: 100,
      completado: true,
      dispositivo: 'PWA Móvil (iOS)',
      visto_en: new Date(Date.now() - 3600000 * 24).toISOString(),
    },
  ],
};

module.exports = { demoStore, makeId };
