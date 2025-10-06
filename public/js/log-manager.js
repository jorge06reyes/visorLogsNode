/**
 * Gestión de logs y su visualización
 */

class LogManager {
    constructor(uiManager) {
        this.ui = uiManager;
        this.logLines = [];
        this.maxLogLines = window.APP_CONFIG.logs.defaultMaxLines;
        this.isPaused = false;
    }    /**
     * Establecer logs iniciales
     */
    setInitialLogs(logs) {
        this.logLines = logs.slice(-this.maxLogLines);
        this.displayCurrentLogs();
        console.log(`✅ Logs iniciales cargados: ${this.logLines.length} líneas`);
    }

    /**
     * Actualizar límite máximo de líneas
     */
    updateMaxLines(newMaxLines) {
        console.log(`🔧 Cambiando límite de ${this.maxLogLines} a ${newMaxLines} líneas`);
        this.maxLogLines = newMaxLines;
        this.maintainMaxLines();
        this.displayCurrentLogs(); // Re-renderizar con el nuevo límite
    }

    /**
     * Obtener estadísticas de logs
     */
    getStats() {
        const container = this.ui.elements.logsContainer;
        return {
            arrayLength: this.logLines.length,
            domElements: container.children.length,
            maxLines: this.maxLogLines,
            isPaused: this.isPaused
        };
    }    /**
     * Agregar un log individual (optimizado y corregido)
     */
    addSingleLog(logLine) {
        if (!this.isPaused) {
            this.logLines.push(logLine);
            
            // Agregar al DOM primero
            this.appendLogToDOM(logLine);
            
            // Luego mantener límites
            this.maintainMaxLines();
            
            this.ui.scrollToBottom();
        }
    }    /**
     * Agregar logs en lote (optimizado y corregido)
     */
    addBatchLogs(logs) {
        if (!this.isPaused && logs.length > 0) {
            const validLogs = logs.filter(logLine => logLine.trim());
            
            if (validLogs.length === 0) return;
            
            // Solo mostrar stats cada 50 logs para evitar spam
            if (validLogs.length > 10 || this.logLines.length % 50 === 0) {
                console.log(`📦 Procesando ${validLogs.length} logs nuevos, total actual: ${this.logLines.length}`);
            }
            
            // Agregar todos los logs válidos al array
            validLogs.forEach(logLine => {
                this.logLines.push(logLine);
            });
            
            // PRIMERO: Re-renderizar o agregar al DOM
            if (validLogs.length <= 10) {
                // Para lotes pequeños, agregar incrementalmente
                validLogs.forEach(logLine => {
                    this.appendLogToDOM(logLine);
                });
            } else {
                // Para lotes grandes, re-renderizar todo
                this.displayCurrentLogs();
            }
            
            // DESPUÉS: Mantener límites (esto afecta solo el array, no el DOM ya renderizado)
            this.maintainMaxLines();
            
            this.ui.scrollToBottom();
        }
    }    /**
     * Agregar una línea de log al DOM sin re-renderizar todo
     */
    appendLogToDOM(logLine) {
        const container = this.ui.elements.logsContainer;
        
        // Si no hay logs, usar displayCurrentLogs
        if (container.innerHTML.includes('no-logs') || container.innerHTML.includes('Logs limpiados')) {
            this.displayCurrentLogs();
            return;
        }
        
        // Crear elemento para la nueva línea
        const logElement = document.createElement('div');
        logElement.className = 'log-line';
        logElement.innerHTML = Utils.formatLogLine(logLine);
        
        // Agregar al final del contenedor
        container.appendChild(logElement);
    }

    /**
     * Limpiar elementos excesivos del DOM (mejorado)
     */
    cleanupExcessDOMElements() {
        const container = this.ui.elements.logsContainer;
        const logElements = container.children;
        
        // Si hay más elementos en el DOM que líneas permitidas, eliminar los antiguos
        if (logElements.length > this.maxLogLines) {
            const excess = logElements.length - this.maxLogLines;
            console.log(`🧹 Limpiando ${excess} elementos excesivos del DOM`);
            
            for (let i = 0; i < excess; i++) {
                container.removeChild(logElements[0]);
            }
            
            console.log(`✅ DOM limpio: ${container.children.length} elementos restantes`);
        }
    }/**
     * Mantener solo las líneas máximas (mejorado)
     */
    maintainMaxLines() {
        if (this.logLines.length > this.maxLogLines) {
            const excess = this.logLines.length - this.maxLogLines;
            this.logLines.splice(0, excess);
            console.log(`🧹 Eliminadas ${excess} líneas antigas del array, manteniendo: ${this.logLines.length}/${this.maxLogLines}`);
            
            // Si eliminamos del array, debemos sincronizar el DOM
            this.syncDOMWithArray();
        }
    }

    /**
     * Sincronizar DOM con el array de logs
     */
    syncDOMWithArray() {
        const container = this.ui.elements.logsContainer;
        const domElements = container.children;
        
        // Si hay más elementos en DOM que en el array, eliminar los excesivos
        while (domElements.length > this.logLines.length) {
            container.removeChild(domElements[0]);
        }
        
        console.log(`🔄 DOM sincronizado: ${domElements.length} elementos visibles`);
    }

    /**
     * Mostrar logs actuales en la UI
     */
    displayCurrentLogs() {
        this.ui.displayLogs(this.logLines);
    }

    /**
     * Limpiar todos los logs
     */
    clearLogs() {
        this.logLines = [];
        this.ui.clearLogs();
    }

    /**
     * Obtener logs actuales como string
     */
    getLogsAsString() {
        return this.logLines.join('\n');
    }

    /**
     * Verificar si hay logs
     */
    hasLogs() {
        return this.logLines.length > 0;
    }

    /**
     * Pausar/reanudar logs
     */
    togglePause() {
        this.isPaused = !this.isPaused;
        return this.isPaused;
    }

    /**
     * Establecer número máximo de líneas
     */
    setMaxLines(maxLines) {
        this.maxLogLines = maxLines;
        this.maintainMaxLines();
        this.displayCurrentLogs();
    }

    /**
     * Obtener estado de pausa
     */
    getPauseState() {
        return this.isPaused;
    }

    /**
     * Establecer estado de pausa
     */
    setPauseState(isPaused) {
        this.isPaused = isPaused;
    }

    /**
     * Obtener número de líneas actuales
     */
    getLineCount() {
        return this.logLines.length;
    }

    /**
     * Obtener máximo de líneas configurado
     */
    getMaxLines() {
        return this.maxLogLines;
    }

    /**
     * Debug: Mostrar estado actual
     */
    debugState() {
        const stats = this.getStats();
        console.group('📊 Log Manager State');
        console.log('📝 Array de logs:', stats.arrayLength);
        console.log('🖼️ Elementos DOM:', stats.domElements);
        console.log('📏 Límite máximo:', stats.maxLines);
        console.log('⏸️ Pausado:', stats.isPaused);
        console.log('🧮 Diferencia Array-DOM:', stats.arrayLength - stats.domElements);
        console.groupEnd();
        
        // Verificar inconsistencias
        if (Math.abs(stats.arrayLength - stats.domElements) > 10) {
            console.warn('⚠️ Posible desincronización entre array y DOM');
        }
        
        return stats;
    }
}

// Exportar globalmente
window.LogManager = LogManager;
