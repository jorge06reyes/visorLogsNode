/**
 * Gestión de descargas de logs
 */

class DownloadManager {
    constructor(uiManager, logManager, containerManager) {
        this.ui = uiManager;
        this.logManager = logManager;
        this.containerManager = containerManager;
    }

    /**
     * Descargar logs actuales mostrados en pantalla
     */
    downloadCurrentLogs() {
        if (!this.logManager.hasLogs()) {
            this.ui.showModal('Sin logs', 'No hay logs para descargar', 'warning');
            return;
        }

        const container = this.containerManager.getCurrentContainer();
        const content = this.logManager.getLogsAsString();
        const filename = `${container?.name || 'container'}-logs-actuales-${Utils.getDateString()}.txt`;
        
        Utils.createDownloadElement(content, filename);
        
        console.log('💾 Descarga de logs actuales completada:', filename);
        this.ui.showModal('Descarga exitosa', 
            `Logs actuales descargados: ${this.logManager.getLineCount()} líneas`, 
            'success'
        );
    }

    /**
     * Descargar logs completos del contenedor (últimos 30MB)
     */
    async downloadFullLogs() {
        const container = this.containerManager.getCurrentContainer();
        
        if (!container) {
            this.ui.showModal('Contenedor requerido', 'Selecciona un contenedor primero', 'warning');
            return;
        }

        // Deshabilitar botón durante la descarga
        this.ui.elements.downloadFullLogsBtn.disabled = true;
        this.ui.elements.downloadFullLogsBtn.textContent = '⏳ Descargando...';

        try {
            console.log('🚀 Iniciando descarga completa de logs para:', container.name);

            const response = await fetch(`${window.APP_CONFIG.basePath}/api/containers/${container.id}/logs/download`);

            if (!response.ok) {
                throw new Error(`Error HTTP: ${response.status} - ${response.statusText}`);
            }

            const data = await response.json();

            console.log(`✅ Descarga completa exitosa: ${data.totalLines} líneas, ${data.sizeMB}MB`);

            if (!data.logs || data.logs.length === 0) {
                this.ui.showModal('Sin logs', 'No se encontraron logs para este contenedor', 'warning');
                return;
            }

            // Crear archivo con todos los logs
            const content = data.logs.join('\n');
            const filename = `${container.name}-logs-completos-${Utils.getDateString()}.txt`;
            
            Utils.createDownloadElement(content, filename);

            // Mostrar resultado
            const truncatedMsg = data.truncated ? ' (truncado a 30MB)' : '';
            const message = `Descarga completa: ${data.totalLines} líneas (${data.sizeMB}MB)${truncatedMsg}`;
            
            this.ui.showModal('Descarga exitosa', message, 'success');

        } catch (error) {
            console.error('❌ Error descargando logs completos:', error);
            
            let errorMessage = 'Error desconocido';
            if (error.name === 'TypeError' && error.message.includes('fetch')) {
                errorMessage = 'Error de conexión con el servidor';
            } else if (error.message.includes('HTTP')) {
                errorMessage = `Error del servidor: ${error.message}`;
            } else {
                errorMessage = error.message;
            }
            
            this.ui.showModal('Error de descarga', `Error descargando logs: ${errorMessage}`, 'error');
        } finally {
            // Restaurar botón
            this.ui.elements.downloadFullLogsBtn.disabled = false;
            this.ui.elements.downloadFullLogsBtn.textContent = '📦 Logs Completos';
        }
    }

    /**
     * Verificar si se puede descargar
     */
    canDownloadCurrent() {
        return this.logManager.hasLogs();
    }

    /**
     * Verificar si se puede descargar logs completos
     */
    canDownloadFull() {
        return this.containerManager.hasSelectedContainer();
    }

    /**
     * Obtener información de descarga actual
     */
    getCurrentDownloadInfo() {
        const container = this.containerManager.getCurrentContainer();
        return {
            containerName: container?.name || 'unknown',
            lineCount: this.logManager.getLineCount(),
            maxLines: this.logManager.getMaxLines()
        };
    }
}

// Exportar globalmente
window.DownloadManager = DownloadManager;
