const mongoose = require('mongoose');

const empresaSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, trim: true },
    direccion: { type: String, trim: true, default: '' },
    correo: { type: String, trim: true, lowercase: true, default: '' },
    telefono: { type: String, trim: true, default: '' },
    industria: { type: String, trim: true, default: 'Manufactura' },
    plan: { type: String, enum: ['basico', 'pro', 'enterprise'], default: 'pro' },
    estado: { type: Boolean, default: true },
  },
  {
    collection: 'empresas',
  }
);

module.exports = mongoose.model('Empresa', empresaSchema);
