const path = require('path');
const mongoose = require('mongoose');

if (!process.env.MONGODB_URI) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
}

let isConnected = false;

async function connectDB() {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    console.log('[DB] MONGODB_URI no definida. Usando modo local de demostración en memoria.');
    return false;
  }

  try {
    await mongoose.connect(uri, {
      dbName: 'GearStreamDb',
    });
    isConnected = true;
    console.log('[DB] Conectado exitosamente a MongoDB Atlas (BD: GearStreamDb).');
    return true;
  } catch (error) {
    console.error('[DB] Error conectando a MongoDB Atlas:', error.message);
    console.log('[DB] Continuando en modo local de demostración.');
    return false;
  }
}

function getConnectionStatus() {
  return isConnected && mongoose.connection.readyState === 1;
}

module.exports = { connectDB, getConnectionStatus };
