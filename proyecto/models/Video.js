const mongoose = require('mongoose');

const videoSchema = new mongoose.Schema(
  {
    empresa_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Empresa',
      required: true,
    },
    subido_por: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
    },
    titulo: { type: String, required: true, trim: true },
    descripcion: { type: String, required: true, trim: true },
    url_video: { type: String, required: true },
    drive_url: { type: String, default: '' },
    drive_folder_url: { type: String, default: '' },
    categoria: { type: String, trim: true, default: 'Seguridad y Operación' },
    maquina_area: { type: String, required: true, trim: true },
    duracion: { type: Number, required: true, min: 60, max: 360, default: 210 },
    pasos_clave: [{ type: String }],
    fecha_publicacion: {
      type: Date,
      default: Date.now,
    },
    estado: { type: Boolean, default: true },
  },
  {
    collection: 'videos',
  }
);

module.exports = mongoose.model('Video', videoSchema);
