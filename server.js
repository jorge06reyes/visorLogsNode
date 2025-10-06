const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

// Importar módulos
const containersRoutes = require('./routes/containers');
const logsRoutes = require('./routes/logs');
const setupLogStreaming = require('./sockets/logStreaming');
const selfDetection = require('./utils/self-detection');

// Configuración
const BASE_PATH = '/monitoreo/logs';
const SOCKET_PATH = '/monitoreo/logs/socket.io/';
const PORT = process.env.PORT || 3000;

console.log('🔧 Configuración del servidor:');
console.log('   BASE_PATH:', BASE_PATH);
console.log('   SOCKET_PATH:', SOCKET_PATH);
console.log('   PORT:', PORT);

// Inicializar aplicación Express
const app = express();
const server = http.createServer(app);

// Configurar Socket.IO
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    },
    transports: ['websocket', 'polling'],
    path: SOCKET_PATH
});

// Middleware global
app.use(express.json());
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
    next();
});

// Servir archivos estáticos
app.use(BASE_PATH, express.static('public'));

// Ruta principal
app.get(BASE_PATH + '/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Usar rutas modulares
app.use(BASE_PATH + '/api/containers', containersRoutes);
app.use(BASE_PATH + '/api/containers', logsRoutes);

// Configurar streaming de logs por WebSocket
setupLogStreaming(io);

// Inicializar detección del propio contenedor
selfDetection.initialize().catch(err => {
    console.log('⚠️ Error en detección propia:', err.message);
});

// Iniciar servidor
server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Servidor corriendo en:`);
    console.log(`   Local: http://localhost:${PORT}${BASE_PATH}`);
    console.log(`   Red:   http://[tu-ip]:${PORT}${BASE_PATH}`);
});
