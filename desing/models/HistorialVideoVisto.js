const mongoose = require('mongoose');

const HistorialVideoVistoSchema = new mongoose.Schema(
  {
    usuario_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
    video_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
    codigo_qr_id: { type: mongoose.Schema.Types.ObjectId, ref: 'CodigoQR', default: null },
    empresa_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Empresa', required: true },
    progreso_porcentaje: { type: Number, min: 0, max: 100, default: 0 },
    completado: { type: Boolean, default: false },
    dispositivo: { type: String, default: 'PWA Móvil' },
    visto_en: { type: Date, default: Date.now },
  },
  {
    collection: 'historial_videos_vistos',
    timestamps: { createdAt: 'creado_en', updatedAt: 'actualizado_en' },
  }
);

module.exports = mongoose.model('HistorialVideoVisto', HistorialVideoVistoSchema);
