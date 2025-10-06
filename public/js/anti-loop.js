/**
 * Utilidades del frontend para prevenir bucles infinitos de logging
 */

class AntiLoop {
    /**
     * Verificar si un contenedor debe ser bloqueado
     */
    static isContainerBlocked(container) {
        if (!container) return false;
        
        const containerName = container.name?.toLowerCase() || '';
        const imageName = container.image?.toLowerCase() || '';
        
        // Nombres exactos bloqueados
        const blockedNames = ['visor-logs', 'docker-logs-viewer'];
        if (blockedNames.includes(containerName)) {
            return true;
        }
        
        // Patrones en nombre
        const namePatterns = ['visor-logs', 'log-viewer', 'dozzle'];
        for (const pattern of namePatterns) {
            if (containerName.includes(pattern)) {
                return true;
            }
        }
        
        // Patrones en imagen
        const imagePatterns = ['visor-logs', 'log-viewer'];
        for (const pattern of imagePatterns) {
            if (imageName.includes(pattern)) {
                return true;
            }
        }
        
        return false;
    }
    
    /**
     * Obtener mensaje de error para contenedor bloqueado
     */
    static getBlockedMessage(containerName) {
        return `No se pueden ver los logs del contenedor "${containerName}" para evitar bucles infinitos de logging.`;
    }
}

// Exportar globalmente
window.AntiLoop = AntiLoop;
