const mongoose = require('mongoose');

const codigoQRSchema = new mongoose.Schema(
  {
    empresa_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Empresa',
      required: true,
    },
    video_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Video',
      required: true,
    },
    codigo: { type: String, required: true, unique: true, trim: true },
    url_imagen: { type: String, default: '' },
    target_url: { type: String, default: '' },
    ubicacion_maquina: { type: String, required: true, trim: true },
    maquina: { type: String, trim: true, default: '' },
    area: { type: String, trim: true, default: 'Planta Principal' },
    escaneos_totales: { type: Number, default: 0 },
    fecha_creacion: {
      type: Date,
      default: Date.now,
    },
    estado: { type: Boolean, default: true },
  },
  {
    collection: 'codigos_qr',
  }
);

module.exports = mongoose.model('CodigoQR', codigoQRSchema);
