const mongoose = require('mongoose');

const UsuarioSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, trim: true },
    correo: { type: String, required: true, unique: true, lowercase: true, trim: true },
    rol: {
      type: String,
      enum: ['operador', 'supervisor', 'admin_rrhh'],
      default: 'operador',
    },
    puesto: { type: String, trim: true, default: 'Operador de Planta' },
    area: { type: String, trim: true, default: 'Producción' },
    empresa_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Empresa', required: true },
    permisos: {
      ver_videos: { type: Boolean, default: true },
      escanear_qr: { type: Boolean, default: true },
      subir_videos: { type: Boolean, default: false },
      eliminar_videos: { type: Boolean, default: false },
      generar_qr: { type: Boolean, default: false },
      gestionar_usuarios: { type: Boolean, default: false },
    },
    activo: { type: Boolean, default: true },
  },
  {
    collection: 'usuarios',
    timestamps: { createdAt: 'creado_en', updatedAt: 'actualizado_en' },
  }
);

module.exports = mongoose.model('Usuario', UsuarioSchema);
