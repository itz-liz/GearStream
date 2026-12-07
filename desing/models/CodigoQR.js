const mongoose = require('mongoose');

const CodigoQRSchema = new mongoose.Schema(
  {
    codigo: { type: String, required: true, unique: true, trim: true },
    etiqueta_ubicacion: { type: String, required: true, trim: true },
    area: { type: String, trim: true, default: 'Línea 1' },
    video_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Video', required: true },
    empresa_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Empresa', required: true },
    qr_data_url: { type: String },
    escaneos_totales: { type: Number, default: 0 },
    activo: { type: Boolean, default: true },
  },
  {
    collection: 'codigos_qr',
    timestamps: { createdAt: 'creado_en', updatedAt: 'actualizado_en' },
  }
);

module.exports = mongoose.model('CodigoQR', CodigoQRSchema);
