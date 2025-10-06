/**
 * Gestión de la interfaz de usuario y modales
 */

class UIManager {
    constructor() {
        this.modal = null;
        this.elements = {};
        this.initializeElements();
        this.initializeModal();
        this.initializeAutoScrollToggle();
    }

    /**
     * Inicializar referencias a elementos del DOM
     */
    initializeElements() {        this.elements = {
            containersList: document.getElementById('containersList'),
            logsContainer: document.getElementById('logsContainer'),
            currentContainer: document.getElementById('currentContainer'),
            maxLinesSelect: document.getElementById('maxLines'),
            refreshBtn: document.getElementById('refreshContainers'),
            clearLogsBtn: document.getElementById('clearLogs'),
            stopLogsBtn: document.getElementById('stopLogs'),
            downloadLogsBtn: document.getElementById('downloadLogs'),
            downloadFullLogsBtn: document.getElementById('downloadFullLogs'),
            autoScrollToggle: document.getElementById('autoScrollToggle')
        };

        // Estado del auto-scroll
        this.autoScrollEnabled = true;
    }

    /**
     * Configurar modal
     */
    initializeModal() {
        this.modal = {
            element: document.getElementById('modal'),
            title: document.getElementById('modalTitle'),
            message: document.getElementById('modalMessage'),
            icon: document.getElementById('modalIcon'),
            button: document.getElementById('modalButton'),
            close: document.getElementById('modalClose')
        };

        // Event listeners para el modal
        this.modal.close.addEventListener('click', () => this.hideModal());
        this.modal.button.addEventListener('click', () => this.hideModal());
        
        // Cerrar con ESC
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modal.element.style.display === 'block') {
                this.hideModal();
            }
        });
    }

    /**
     * Inicializar toggle de auto-scroll
     */
    initializeAutoScrollToggle() {
        if (this.elements.autoScrollToggle) {
            this.elements.autoScrollToggle.addEventListener('change', (e) => {
                this.autoScrollEnabled = e.target.checked;
                console.log(`🔄 Auto-scroll ${this.autoScrollEnabled ? 'habilitado' : 'deshabilitado'}`);
                
                // Si se habilita el auto-scroll, hacer scroll al final inmediatamente
                if (this.autoScrollEnabled) {
                    this.forceScrollToBottom();
                }
            });
            
            // Sincronizar estado inicial
            this.autoScrollEnabled = this.elements.autoScrollToggle.checked;
        }
    }

    /**
     * Mostrar modal con diferentes tipos
     */
    showModal(title, message, type = 'info') {
        this.modal.title.textContent = title;
        this.modal.message.textContent = message;
        
        // Resetear clases del botón
        this.modal.button.className = 'modal-btn';
        
        // Configurar según el tipo
        switch(type) {
            case 'success':
                this.modal.icon.textContent = '✅';
                this.modal.button.classList.add('success');
                break;
            case 'error':
                this.modal.icon.textContent = '❌';
                this.modal.button.classList.add('error');
                break;
            case 'warning':
                this.modal.icon.textContent = '⚠️';
                this.modal.button.classList.add('warning');
                break;
            default:
                this.modal.icon.textContent = 'ℹ️';
        }
        
        this.modal.element.style.display = 'block';
    }

    /**
     * Ocultar modal
     */
    hideModal() {
        this.modal.element.style.display = 'none';
    }

    /**
     * Mostrar estado de reconexión
     */
    showReconnecting() {
        this.elements.logsContainer.innerHTML = '<div class="no-logs" style="color:#4299e1;font-weight:500;">🔄 Reconectando stream de logs...</div>';
    }

    /**
     * Mostrar estado desconectado
     */
    showDisconnected() {
        this.elements.logsContainer.innerHTML = '<div class="no-logs" style="color:#f44336;font-weight:500;">🔌 Desconectado del servidor. Intentando reconectar...</div>';
    }

    /**
     * Mostrar error
     */
    showError(message) {
        this.elements.logsContainer.innerHTML = `<div class="no-logs" style="color: #f44336;">❌ ${message}</div>`;
    }

    /**
     * Actualizar estado del botón de pausa
     */
    updateStopButton(isPaused) {
        this.elements.stopLogsBtn.textContent = isPaused ? '▶️ Reanudar' : '⏸️ Pausar';
    }    /**
     * Actualizar contenedor actual en la UI
     */
    updateCurrentContainer(container) {
        const isOwnContainer = window.AntiLoop && AntiLoop.isContainerBlocked(container);
        
        // Actualizar texto del contenedor actual
        let containerText = `${container.name} (${container.id})`;
        
        if (isOwnContainer) {
            containerText += ' - LOGS FILTRADOS';
            
            // Agregar indicador visual si no existe
            if (!document.querySelector('.own-logs-indicator')) {
                const indicator = document.createElement('span');
                indicator.className = 'own-logs-indicator';
                indicator.textContent = '🔍 Solo errores y warnings';
                indicator.title = 'Los logs verbosos del propio contenedor están filtrados para evitar bucles infinitos';
                this.elements.currentContainer.parentNode.appendChild(indicator);
            }
        } else {
            // Remover indicador si existe
            const indicator = document.querySelector('.own-logs-indicator');
            if (indicator) {
                indicator.remove();
            }
        }
        
        this.elements.currentContainer.textContent = containerText;
        
        // Habilitar botones de logs
        this.elements.downloadLogsBtn.disabled = false;
        this.elements.downloadFullLogsBtn.disabled = false;
        this.elements.clearLogsBtn.disabled = false;
        this.elements.stopLogsBtn.disabled = false;
    }

    /**
     * Deshabilitar botones al inicio
     */
    disableButtons() {
        this.elements.downloadLogsBtn.disabled = true;
        this.elements.downloadFullLogsBtn.disabled = true;
        this.elements.clearLogsBtn.disabled = true;
        this.elements.stopLogsBtn.disabled = true;
    }    /**
     * Scroll automático inteligente al final
     */
    scrollToBottom() {
        // Solo hacer scroll si el auto-scroll está habilitado
        if (!this.autoScrollEnabled) {
            return;
        }
        
        const container = this.elements.logsContainer;
        const wasAtBottom = this.isScrolledToBottom();
        
        // Solo hacer auto-scroll si el usuario estaba al final
        // Esto evita mover el scroll si el usuario está leyendo logs anteriores
        if (wasAtBottom) {
            // Usar requestAnimationFrame para un scroll suave
            requestAnimationFrame(() => {
                container.scrollTop = container.scrollHeight;
            });
        }
    }

    /**
     * Verificar si el scroll está al final (con tolerancia)
     */
    isScrolledToBottom() {
        const container = this.elements.logsContainer;
        const tolerance = 50; // 50px de tolerancia
        return container.scrollHeight - container.clientHeight <= container.scrollTop + tolerance;
    }    /**
     * Forzar scroll al final (sin verificar posición)
     */
    forceScrollToBottom() {
        const container = this.elements.logsContainer;
        requestAnimationFrame(() => {
            container.scrollTop = container.scrollHeight;
        });
    }

    /**
     * Obtener estado del auto-scroll
     */
    isAutoScrollEnabled() {
        return this.autoScrollEnabled;
    }

    /**
     * Establecer estado del auto-scroll
     */
    setAutoScrollEnabled(enabled) {
        this.autoScrollEnabled = enabled;
        if (this.elements.autoScrollToggle) {
            this.elements.autoScrollToggle.checked = enabled;
        }
        
        // Si se habilita, hacer scroll al final
        if (enabled) {
            this.forceScrollToBottom();
        }
    }    /**
     * Mostrar logs en el contenedor
     */
    displayLogs(logLines) {
        if (logLines.length === 0) {
            this.elements.logsContainer.innerHTML = '<div class="no-logs">No hay logs disponibles</div>';
            return;
        }
        
        const logsHtml = logLines.map(line => Utils.formatLogLine(line)).join('');
        this.elements.logsContainer.innerHTML = logsHtml;
        
        // Hacer scroll al final solo si el auto-scroll está habilitado
        if (this.autoScrollEnabled) {
            this.forceScrollToBottom();
        }
    }

    /**
     * Limpiar logs de la UI
     */
    clearLogs() {
        this.elements.logsContainer.innerHTML = '<div class="no-logs">Logs limpiados</div>';
    }

    /**
     * Obtener el valor de máximas líneas seleccionado
     */
    getMaxLines() {
        return parseInt(this.elements.maxLinesSelect.value);
    }
}

// Exportar globalmente
window.UIManager = UIManager;
