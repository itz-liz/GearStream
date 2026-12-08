const mongoose = require('mongoose');

const VideoSchema = new mongoose.Schema(
  {
    titulo: { type: String, required: true, trim: true },
    descripcion: { type: String, required: true, trim: true },
    categoria: { type: String, trim: true, default: 'Seguridad y Operación' },
    maquina_area: { type: String, required: true, trim: true },
    duracion_segundos: { type: Number, required: true, min: 60, max: 360 },
    url_video: { type: String, required: true },
    miniatura_url: { type: String, default: '' },
    pasos_clave: [{ type: String }],
    empresa_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Empresa', required: true },
    subido_por: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
    activo: { type: Boolean, default: true },
  },
  {
    collection: 'videos',
    timestamps: { createdAt: 'creado_en', updatedAt: 'actualizado_en' },
  }
);

module.exports = mongoose.model('Video', VideoSchema);
