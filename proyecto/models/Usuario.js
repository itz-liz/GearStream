const mongoose = require('mongoose');

const usuarioSchema = new mongoose.Schema(
  {
    empresa_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Empresa',
      required: function () {
        return this.rol !== 'admin_sistema';
      },
    },
    nombre: { type: String, required: true, trim: true },
    correo: { type: String, required: true, unique: true, lowercase: true, trim: true },
    contraseña: { type: String, default: '' },
    debe_cambiar_password: { type: Boolean, default: false },
    rol: {
      type: String,
      enum: ['empleado', 'becario', 'rh', 'gerente_area', 'admin_sistema'],
      default: 'empleado',
    },
    puesto: { type: String, trim: true, default: 'Empleado' },
    area: { type: String, trim: true, default: 'Producción' },
    permisos: {
      ver_videos: { type: Boolean, default: true },
      escanear_qr: { type: Boolean, default: true },
      subir_videos: { type: Boolean, default: false },
      eliminar_videos: { type: Boolean, default: false },
      generar_qr: { type: Boolean, default: false },
      gestionar_usuarios: { type: Boolean, default: false },
      eliminar_usuarios: { type: Boolean, default: false },
    },
    fecha_registro: {
      type: Date,
      default: Date.now,
    },
    estado: { type: Boolean, default: true },
  },
  {
    collection: 'usuarios',
  }
);

module.exports = mongoose.model('Usuario', usuarioSchema);
