/**
 * Utilidades para prevenir bucles infinitos de logging
 */

// Configuración de protección anti-bucle
const ANTI_LOOP_CONFIG = {
    // Nombres de contenedores bloqueados (exactos)
    blockedContainerNames: [
        'visor-logs',
        'docker-logs-viewer'
    ],
    
    // Patrones de nombres bloqueados (incluye)
    blockedNamePatterns: [
        'visor-logs',
        'log-viewer',
        'dozzle'
    ],
    
    // Patrones de imágenes bloqueadas
    blockedImagePatterns: [
        'visor-logs',
        'log-viewer'
    ],
    
    // Nivel máximo de logs verbosos antes de silenciar
    maxVerboseClients: 2
};

/**
 * Verificar si un contenedor debe ser bloqueado para evitar bucles
 */
function isContainerBlocked(containerInfo) {
    if (!containerInfo) return false;
    
    const containerName = containerInfo.Name?.replace('/', '') || '';
    const imageName = containerInfo.Config?.Image || '';
    
    // Verificar nombre exacto
    if (ANTI_LOOP_CONFIG.blockedContainerNames.includes(containerName)) {
        return true;
    }
    
    // Verificar patrones en nombre
    for (const pattern of ANTI_LOOP_CONFIG.blockedNamePatterns) {
        if (containerName.toLowerCase().includes(pattern.toLowerCase())) {
            return true;
        }
    }
    
    // Verificar patrones en imagen
    for (const pattern of ANTI_LOOP_CONFIG.blockedImagePatterns) {
        if (imageName.toLowerCase().includes(pattern.toLowerCase())) {
            return true;
        }
    }
    
    return false;
}

/**
 * Verificar si se deben mostrar logs verbosos
 */
function shouldShowVerboseLogs(activeClientsCount) {
    return activeClientsCount <= ANTI_LOOP_CONFIG.maxVerboseClients;
}

/**
 * Obtener mensaje de error para contenedor bloqueado
 */
function getBlockedContainerMessage(containerName) {
    return `No se pueden ver los logs del contenedor "${containerName}" para evitar bucles infinitos de logging. Este contenedor parece ser el propio visor de logs.`;
}

module.exports = {
    ANTI_LOOP_CONFIG,
    isContainerBlocked,
    shouldShowVerboseLogs,
    getBlockedContainerMessage
};
