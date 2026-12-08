const mongoose = require('mongoose');

const historialSchema = new mongoose.Schema(
  {
    usuario_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: true,
    },
    video_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Video',
      required: true,
    },
    codigo_qr_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CodigoQR',
      default: null,
    },
    empresa_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Empresa',
    },
    progreso_porcentaje: { type: Number, min: 0, max: 100, default: 0 },
    dispositivo: { type: String, default: 'Web' },
    fecha_inicio: {
      type: Date,
      default: Date.now,
    },
    completado: { type: Boolean, default: false },
  },
  {
    collection: 'historial_videos_vistos',
  }
);

module.exports = mongoose.model('HistorialVideosVistos', historialSchema);
