/**
 * Configuración global de la aplicación
 */

// Detectar automáticamente el basePath desde la URL actual
const currentLocation = window.location;
const CONFIG = {
    basePath: `${currentLocation.protocol}//${currentLocation.host}/monitoreo/logs`,
    
    // Configuración de Socket.IO
    socket: {
        transports: ['websocket', 'polling'],
        path: '/monitoreo/logs/socket.io/',
        autoConnect: true,
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5,
        timeout: 10000
    },
    
    // Configuración de logs
    logs: {
        defaultMaxLines: 100,
        throttleDelay: 100,
        batchSize: 50
    },
    
    // Configuración de descarga
    download: {
        maxSizeMB: 30
    }
};

console.log('🔧 Configuración cargada - Base path:', CONFIG.basePath);

// Exportar configuración globalmente
window.APP_CONFIG = CONFIG;
