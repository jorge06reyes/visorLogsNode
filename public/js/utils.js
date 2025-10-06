/**
 * Utilidades generales de la aplicación
 */

class Utils {
    /**
     * Formatear timestamp para mostrar
     */
    static formatTimestamp(timestamp) {
        try {
            const date = new Date(timestamp);
            return date.toLocaleTimeString();
        } catch {
            return timestamp;
        }
    }

    /**
     * Escapar HTML para evitar XSS
     */
    static escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Limpiar caracteres de control de Docker
     */
    static cleanDockerOutput(logLine) {
        return logLine.replace(/[\x00-\x08\x0E-\x1F\x7F]/g, '');
    }

    /**
     * Determinar el tipo de log basado en contenido
     */
    static getLogType(content) {
        const lowerContent = content.toLowerCase();
        
        if (lowerContent.includes('error') || lowerContent.includes('exception') || lowerContent.includes('fail')) {
            return 'error';
        } else if (lowerContent.includes('warn') || lowerContent.includes('warning')) {
            return 'warning';
        } else if (lowerContent.includes('info') || lowerContent.includes('debug')) {
            return 'info';
        }
        return 'default';
    }

    /**
     * Parsear línea de log con timestamp
     */
    static parseLogLine(logLine) {
        const cleanLine = this.cleanDockerOutput(logLine);
        const timestampMatch = cleanLine.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z?)\s*(.*)/);
        
        if (timestampMatch) {
            return {
                timestamp: timestampMatch[1],
                content: timestampMatch[2]
            };
        }
        
        return {
            timestamp: '',
            content: cleanLine
        };
    }

    /**
     * Crear elemento de log formateado
     */
    static formatLogLine(logLine) {
        const { timestamp, content } = this.parseLogLine(logLine);
        const logType = this.getLogType(content);
        const logClass = logType !== 'default' ? `log-${logType}` : '';
        
        return `
            <div class="log-line ${logClass}">
                ${timestamp ? `<span class="log-timestamp">${this.formatTimestamp(timestamp)}</span>` : ''}
                <span class="log-content">${this.escapeHtml(content)}</span>
            </div>
        `;
    }

    /**
     * Crear elemento de descarga
     */
    static createDownloadElement(content, filename) {
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    /**
     * Formatear fecha para nombres de archivo
     */
    static getDateString() {
        return new Date().toISOString().slice(0, 10);
    }

    /**
     * Debounce function para optimizar eventos
     */
    static debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
}

// Exportar globalmente
window.Utils = Utils;
