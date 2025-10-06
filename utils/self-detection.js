/**
 * Utilidades para detectar dinámicamente el propio contenedor
 */

const docker = require('./docker');

let ownContainerId = null;
let ownContainerInfo = null;

/**
 * Detectar el ID del propio contenedor
 */
async function detectOwnContainer() {
    try {
        // Intentar leer el ID del contenedor desde el archivo del sistema
        const fs = require('fs');
        const path = '/proc/self/cgroup';
        
        if (fs.existsSync(path)) {
            const cgroupContent = fs.readFileSync(path, 'utf8');
            const match = cgroupContent.match(/docker[/-]([a-f0-9]{64})/);
            if (match) {
                ownContainerId = match[1];
                console.log('🔍 Propio contenedor detectado:', ownContainerId.substring(0, 12));
                
                // Obtener info completa del contenedor
                const containerInfo = await docker.getContainer(ownContainerId).inspect();
                ownContainerInfo = containerInfo;
                
                return ownContainerId;
            }
        }
        
        // Fallback: buscar por variables de entorno comunes
        const hostname = require('os').hostname();
        console.log('🔍 Hostname detectado:', hostname);
        
        // Buscar contenedor con este hostname
        const containers = await docker.listContainers();
        const selfContainer = containers.find(container => 
            container.Id.startsWith(hostname) || 
            container.Names.some(name => name.includes(hostname))
        );
        
        if (selfContainer) {
            ownContainerId = selfContainer.Id;
            ownContainerInfo = await docker.getContainer(ownContainerId).inspect();
            console.log('🔍 Propio contenedor encontrado por hostname:', ownContainerId.substring(0, 12));
            return ownContainerId;
        }
        
    } catch (error) {
        console.log('⚠️ No se pudo detectar el propio contenedor:', error.message);
    }
    
    return null;
}

/**
 * Verificar si un contenedor es el propio
 */
function isOwnContainer(containerId) {
    if (!ownContainerId) return false;
    return containerId === ownContainerId || containerId.startsWith(ownContainerId.substring(0, 12));
}

/**
 * Filtrar logs del propio contenedor (solo errores)
 */
function filterOwnContainerLogs(logLine, containerId) {
    if (!isOwnContainer(containerId)) {
        return logLine; // Contenedor externo, mostrar todos los logs
    }
    
    // Es el propio contenedor, filtrar solo errores y warnings
    const line = logLine.toLowerCase();
    
    // Patrones de logs importantes que SÍ queremos ver
    const importantPatterns = [
        'error',
        'err:',
        'warning',
        'warn:',
        'fatal',
        'exception',
        'failed',
        'timeout',
        'refused',
        'denied',
        'unauthorized',
        'forbidden',
        'not found',
        '404',
        '500',
        '502',
        '503',
        'crash',
        'killed',
        'exit'
    ];
    
    // Patrones verbosos que NO queremos ver del propio contenedor
    const verbosePatterns = [
        'conectado desde',
        'solicitud de logs',
        'cliente desconectado',
        'streaming logs',
        'websocket',
        'socket.io',
        'nueva conexión',
        'logs iniciales',
        'contenedor activo',
        'get /monitoreo',
        'info:',
        'debug:'
    ];
    
    // Si contiene patrones verbosos, filtrar
    for (const pattern of verbosePatterns) {
        if (line.includes(pattern)) {
            return null; // Filtrar este log
        }
    }
    
    // Si contiene patrones importantes, mostrar
    for (const pattern of importantPatterns) {
        if (line.includes(pattern)) {
            return `[PROPIO] ${logLine}`; // Marcar como propio
        }
    }
    
    // Logs neutros del propio contenedor, mostrar pero marcados
    if (logLine.trim().length > 10) { // Solo si no es una línea muy corta
        return `[PROPIO] ${logLine}`;
    }
    
    return null; // Filtrar líneas muy cortas o vacías
}

/**
 * Obtener información del propio contenedor
 */
function getOwnContainerInfo() {
    return {
        id: ownContainerId,
        shortId: ownContainerId ? ownContainerId.substring(0, 12) : null,
        info: ownContainerInfo
    };
}

/**
 * Inicializar detección (llamar al inicio del servidor)
 */
async function initialize() {
    console.log('🔍 Iniciando detección del propio contenedor...');
    await detectOwnContainer();
    
    if (ownContainerId) {
        console.log('✅ Detección completada');
        console.log(`   ID completo: ${ownContainerId}`);
        console.log(`   ID corto: ${ownContainerId.substring(0, 12)}`);
        if (ownContainerInfo) {
            console.log(`   Nombre: ${ownContainerInfo.Name}`);
            console.log(`   Imagen: ${ownContainerInfo.Config.Image}`);
        }
    } else {
        console.log('⚠️ No se ejecuta en contenedor o no se pudo detectar');
    }
}

module.exports = {
    initialize,
    detectOwnContainer,
    isOwnContainer,
    filterOwnContainerLogs,
    getOwnContainerInfo
};
