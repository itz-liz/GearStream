const crypto = require('crypto');

function makeId() {
  return crypto.randomBytes(12).toString('hex');
}

const empresaId1 = '65f000000000000000000001';
const empresaId2 = '65f000000000000000000002';

const userGerenteId = '65f100000000000000000000';
const userRhId = '65f100000000000000000001';
const userEmpId1 = '65f100000000000000000002';
const userBecId1 = '65f100000000000000000003';
const userEmpId2 = '65f100000000000000000004';

const videoId1 = '65f200000000000000000001';
const videoId2 = '65f200000000000000000002';
const videoId3 = '65f200000000000000000003';
const videoId4 = '65f200000000000000000004';

const qrId1 = '65f300000000000000000001';
const qrId2 = '65f300000000000000000002';
const qrId3 = '65f300000000000000000003';
const qrId4 = '65f300000000000000000004';

const dayMs = 86400000;

const demoStore = {
  empresas: [
    {
      _id: empresaId1,
      nombre: 'Manufactura Atlas Norte S.A. de C.V.',
      direccion: 'Av. Industrial 450, Parque Norte',
      correo: 'contacto@atlasnorte.com',
      telefono: '442-555-0190',
      industria: 'Automotriz y Ensamble',
      plan: 'enterprise',
      estado: true,
    },
    {
      _id: empresaId2,
      nombre: 'Logística Industrial del Bajío',
      direccion: 'Blvd. Logístico 120, Nave 4',
      correo: 'operaciones@bajio.com',
      telefono: '477-555-0142',
      industria: 'Almacenamiento y Logística',
      plan: 'pro',
      estado: true,
    },
  ],
  usuarios: [
    {
      _id: userRhId,
      empresa_id: empresaId1,
      nombre: 'Valeria Mendoza',
      correo: 'valeria.rh@atlasnorte.com',
      rol: 'rh',
      puesto: 'Especialista de Recursos Humanos',
      area: 'Recursos Humanos',
      permisos: {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: true,
        eliminar_videos: true,
        generar_qr: true,
        gestionar_usuarios: false,
        eliminar_usuarios: false,
      },
      fecha_registro: new Date(Date.now() - dayMs * 25).toISOString(),
      estado: true,
    },
    {
      _id: userGerenteId,
      empresa_id: empresaId1,
      nombre: 'Roberto Castellanos',
      correo: 'roberto.gerente@atlasnorte.com',
      rol: 'gerente_area',
      puesto: 'Gerente de Área Operativa',
      area: 'Operaciones y Planta',
      permisos: {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: true,
        eliminar_videos: true,
        generar_qr: true,
        gestionar_usuarios: true,
        eliminar_usuarios: true,
      },
      fecha_registro: new Date(Date.now() - dayMs * 28).toISOString(),
      estado: true,
    },
    {
      _id: userEmpId1,
      empresa_id: empresaId1,
      nombre: 'Carlos Hernández',
      correo: 'carlos.emp@atlasnorte.com',
      rol: 'empleado',
      puesto: 'Operador CNC Nivel II',
      area: 'Línea de Maquinado 1',
      permisos: {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: false,
        eliminar_videos: false,
        generar_qr: false,
        gestionar_usuarios: false,
        eliminar_usuarios: false,
      },
      fecha_registro: new Date(Date.now() - dayMs * 20).toISOString(),
      estado: true,
    },
    {
      _id: userBecId1,
      empresa_id: empresaId1,
      nombre: 'Sofía Ramírez',
      correo: 'sofia.becaria@atlasnorte.com',
      rol: 'becario',
      puesto: 'Becaria de Ingeniería Industrial',
      area: 'Prensas e Inyección',
      permisos: {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: false,
        eliminar_videos: false,
        generar_qr: false,
        gestionar_usuarios: false,
        eliminar_usuarios: false,
      },
      fecha_registro: new Date(Date.now() - dayMs * 12).toISOString(),
      estado: true,
    },
    {
      _id: userEmpId2,
      empresa_id: empresaId1,
      nombre: 'Diego Morales',
      correo: 'diego.emp@atlasnorte.com',
      rol: 'empleado',
      puesto: 'Técnico de Mantenimiento',
      area: 'Almacén Central',
      permisos: {
        ver_videos: true,
        escanear_qr: true,
        subir_videos: false,
        eliminar_videos: false,
        generar_qr: false,
        gestionar_usuarios: false,
        eliminar_usuarios: false,
      },
      fecha_registro: new Date(Date.now() - dayMs * 9).toISOString(),
      estado: true,
    },
  ],
  videos: [
    {
      _id: videoId1,
      empresa_id: empresaId1,
      subido_por: userRhId,
      titulo: 'Arranque Seguro y Calibración de Torno CNC',
      descripcion: 'Procedimiento visual de 3:35 min para verificar guardas, lubricación y punto cero antes de iniciar turno.',
      url_video: 'https://drive.google.com/file/d/1AtlasDemoCNC04/view',
      drive_url: 'https://drive.google.com/file/d/1AtlasDemoCNC04/view',
      drive_folder_url: 'https://drive.google.com/drive/folders/1CapacitacionPlantaAtlas',
      categoria: 'Maquinaria CNC',
      maquina_area: 'Torno CNC Mazak #04 - Línea 1',
      duracion: 215,
      pasos_clave: [
        'Verificar paro de emergencia y presión neumática (6 bar)',
        'Revisar nivel de refrigerante y lubricación de guías',
        'Ejecutar ciclo de homing en ejes X y Z',
      ],
      fecha_publicacion: new Date(Date.now() - dayMs * 10).toISOString(),
      estado: true,
    },
    {
      _id: videoId2,
      empresa_id: empresaId1,
      subido_por: userRhId,
      titulo: 'Protocolo LOTO: Bloqueo y Etiquetado de Prensa',
      descripcion: 'Microcápsula obligatoria de 4 minutos para desenergización segura antes de mantenimiento preventivo.',
      url_video: 'https://drive.google.com/file/d/1AtlasDemoLOTO200T/view',
      drive_url: 'https://drive.google.com/file/d/1AtlasDemoLOTO200T/view',
      drive_folder_url: 'https://drive.google.com/drive/folders/1CapacitacionPlantaAtlas',
      categoria: 'Seguridad LOTO',
      maquina_area: 'Prensa Hidráulica 200T - Nave B',
      duracion: 245,
      pasos_clave: [
        'Notificar al supervisor de área y detener ciclo',
        'Aislar interruptor principal y colocar candado personal',
      ],
      fecha_publicacion: new Date(Date.now() - dayMs * 7).toISOString(),
      estado: true,
    },
    {
      _id: videoId3,
      empresa_id: empresaId1,
      subido_por: userRhId,
      titulo: 'Inspección Rápida de Montacargas Eléctrico',
      descripcion: 'Checklist visual de 3 minutos previo al uso: batería, horquillas, torreta y frenos de servicio.',
      url_video: 'https://drive.google.com/file/d/1AtlasDemoMontacargas/view',
      drive_url: 'https://drive.google.com/file/d/1AtlasDemoMontacargas/view',
      drive_folder_url: 'https://drive.google.com/drive/folders/1CapacitacionPlantaAtlas',
      categoria: 'Logística',
      maquina_area: 'Bahía de Carga 02 - Almacén Central',
      duracion: 190,
      pasos_clave: [
        'Revisar carga de batería y ausencia de fugas',
        'Comprobar estado de horquillas y mástil',
      ],
      fecha_publicacion: new Date(Date.now() - dayMs * 4).toISOString(),
      estado: true,
    },
    {
      _id: videoId4,
      empresa_id: empresaId1,
      subido_por: userRhId,
      titulo: 'Control de Calidad y Metrología en Línea',
      descripcion: 'Uso correcto de micrómetro digital y registro de tolerancias en piezas de ensamble.',
      url_video: 'https://drive.google.com/file/d/1AtlasDemoCalidad01/view',
      drive_url: 'https://drive.google.com/file/d/1AtlasDemoCalidad01/view',
      drive_folder_url: 'https://drive.google.com/drive/folders/1CapacitacionPlantaAtlas',
      categoria: 'Calidad',
      maquina_area: 'Mesa de Inspección 01 - Ensamble',
      duracion: 185,
      pasos_clave: [
        'Calibrar a cero el micrómetro antes de medir',
        'Tomar 3 puntos de referencia por lote',
      ],
      fecha_publicacion: new Date(Date.now() - dayMs * 2).toISOString(),
      estado: true,
    },
  ],
  codigos_qr: [
    {
      _id: qrId1,
      empresa_id: empresaId1,
      video_id: videoId1,
      codigo: 'QR-CNC-04',
      url_imagen: '',
      ubicacion_maquina: 'Torno CNC Mazak #04 (Tablero Frontal)',
      maquina: 'Torno CNC Mazak #04',
      area: 'Línea de Maquinado 1',
      escaneos_totales: 42,
      fecha_creacion: new Date(Date.now() - dayMs * 9).toISOString(),
      estado: true,
    },
    {
      _id: qrId2,
      empresa_id: empresaId1,
      video_id: videoId2,
      codigo: 'QR-LOTO-200T',
      url_imagen: '',
      ubicacion_maquina: 'Prensa Hidráulica 200T (Gabinete Eléctrico)',
      maquina: 'Prensa Hidráulica 200T',
      area: 'Nave B - Prensas',
      escaneos_totales: 29,
      fecha_creacion: new Date(Date.now() - dayMs * 6).toISOString(),
      estado: true,
    },
    {
      _id: qrId3,
      empresa_id: empresaId1,
      video_id: videoId3,
      codigo: 'QR-MONT-02',
      url_imagen: '',
      ubicacion_maquina: 'Estación de Carga Montacargas #02',
      maquina: 'Montacargas Eléctrico #02',
      area: 'Almacén Central',
      escaneos_totales: 18,
      fecha_creacion: new Date(Date.now() - dayMs * 3).toISOString(),
      estado: true,
    },
    {
      _id: qrId4,
      empresa_id: empresaId1,
      video_id: videoId4,
      codigo: 'QR-CAL-01',
      url_imagen: '',
      ubicacion_maquina: 'Mesa de Inspección 01',
      maquina: 'Estación Metrología 01',
      area: 'Calidad y Ensamble',
      escaneos_totales: 15,
      fecha_creacion: new Date(Date.now() - dayMs * 1).toISOString(),
      estado: true,
    },
  ],
  historial_videos_vistos: [
    { _id: makeId(), usuario_id: userEmpId1, video_id: videoId1, codigo_qr_id: qrId1, empresa_id: empresaId1, progreso_porcentaje: 100, completado: true, dispositivo: 'Android', fecha_inicio: new Date(Date.now() - 3600000 * 3).toISOString() },
    { _id: makeId(), usuario_id: userBecId1, video_id: videoId2, codigo_qr_id: qrId2, empresa_id: empresaId1, progreso_porcentaje: 100, completado: true, dispositivo: 'iOS', fecha_inicio: new Date(Date.now() - 3600000 * 6).toISOString() },
    { _id: makeId(), usuario_id: userEmpId2, video_id: videoId3, codigo_qr_id: qrId3, empresa_id: empresaId1, progreso_porcentaje: 100, completado: true, dispositivo: 'Android', fecha_inicio: new Date(Date.now() - dayMs * 1).toISOString() },
    { _id: makeId(), usuario_id: userEmpId1, video_id: videoId4, codigo_qr_id: qrId4, empresa_id: empresaId1, progreso_porcentaje: 80, completado: false, dispositivo: 'Android', fecha_inicio: new Date(Date.now() - dayMs * 1 - 7200000).toISOString() },
    { _id: makeId(), usuario_id: userBecId1, video_id: videoId1, codigo_qr_id: qrId1, empresa_id: empresaId1, progreso_porcentaje: 100, completado: true, dispositivo: 'iOS', fecha_inicio: new Date(Date.now() - dayMs * 2).toISOString() },
    { _id: makeId(), usuario_id: userEmpId2, video_id: videoId2, codigo_qr_id: qrId2, empresa_id: empresaId1, progreso_porcentaje: 100, completado: true, dispositivo: 'Android', fecha_inicio: new Date(Date.now() - dayMs * 3).toISOString() },
    { _id: makeId(), usuario_id: userEmpId1, video_id: videoId2, codigo_qr_id: qrId2, empresa_id: empresaId1, progreso_porcentaje: 65, completado: false, dispositivo: 'Android', fecha_inicio: new Date(Date.now() - dayMs * 4).toISOString() },
    { _id: makeId(), usuario_id: userBecId1, video_id: videoId3, codigo_qr_id: qrId3, empresa_id: empresaId1, progreso_porcentaje: 100, completado: true, dispositivo: 'iOS', fecha_inicio: new Date(Date.now() - dayMs * 5).toISOString() },
    { _id: makeId(), usuario_id: userEmpId2, video_id: videoId4, codigo_qr_id: qrId4, empresa_id: empresaId1, progreso_porcentaje: 100, completado: true, dispositivo: 'Android', fecha_inicio: new Date(Date.now() - dayMs * 6).toISOString() },
  ],
};

module.exports = { demoStore, makeId };
