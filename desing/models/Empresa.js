const mongoose = require('mongoose');

const EmpresaSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, trim: true },
    rfc: { type: String, trim: true },
    industria: { type: String, trim: true },
    plan: { type: String, enum: ['basico', 'pro', 'enterprise'], default: 'pro' },
    activa: { type: Boolean, default: true },
  },
  {
    collection: 'empresas',
    timestamps: { createdAt: 'creado_en', updatedAt: 'actualizado_en' },
  }
);

module.exports = mongoose.model('Empresa', EmpresaSchema);
