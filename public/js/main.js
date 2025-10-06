/**
 * Archivo principal de la aplicación - Inicialización y coordinación
 */

class App {
    constructor() {
        this.ui = null;
        this.logManager = null;
        this.containerManager = null;
        this.socketManager = null;
        this.downloadManager = null;
        
        // Inicializar cuando el DOM esté listo
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.initialize());
        } else {
            this.initialize();
        }
    }

    /**
     * Inicializar todos los managers de la aplicación
     */
    async initialize() {
        console.log('🚀 Inicializando aplicación...');

        try {
            // Inicializar managers en orden de dependencia
            this.ui = new UIManager();
            this.logManager = new LogManager(this.ui);
            this.containerManager = new ContainerManager(this.ui);
            this.socketManager = new SocketManager(this.ui, this.logManager);
            this.downloadManager = new DownloadManager(this.ui, this.logManager, this.containerManager);

            // Configurar interacciones entre managers
            this.setupManagerInteractions();

            // Configurar event listeners de la UI
            this.setupEventListeners();

            // Deshabilitar botones al inicio
            this.ui.disableButtons();

            // Cargar contenedores iniciales
            await this.containerManager.loadContainers();

            // Exponer funciones de debugging globalmente
            this.exposeDebugFunctions();

            console.log('✅ Aplicación inicializada correctamente');

        } catch (error) {
            console.error('❌ Error inicializando aplicación:', error);
            this.ui?.showModal('Error de inicialización', 
                `Error al inicializar la aplicación: ${error.message}`, 
                'error'
            );
        }
    }

    /**
     * Configurar interacciones entre managers
     */
    setupManagerInteractions() {
        // Cuando se selecciona un contenedor
        this.containerManager.onContainerSelect((container) => {
            // Detener logs anteriores
            this.socketManager.stopLogs();
            
            // Limpiar logs actuales
            this.logManager.clearLogs();
            
            // Configurar para el nuevo contenedor
            this.logManager.setMaxLines(this.ui.getMaxLines());
            this.logManager.setPauseState(false);
            this.ui.updateStopButton(false);
            
            // Iniciar streaming de logs
            this.socketManager.watchLogs(container.id, this.logManager.getMaxLines());
        });
    }

    /**
     * Configurar event listeners de la UI
     */
    setupEventListeners() {
        // Cambio en el número máximo de líneas
        this.ui.elements.maxLinesSelect.addEventListener('change', (e) => {
            const maxLines = parseInt(e.target.value);
            this.logManager.setMaxLines(maxLines);
            
            // Si hay un contenedor seleccionado y no está pausado, reiniciar stream
            const container = this.containerManager.getCurrentContainer();
            if (container && !this.logManager.getPauseState()) {
                this.socketManager.watchLogs(container.id, maxLines);
            }
        });

        // Botón actualizar contenedores
        this.ui.elements.refreshBtn.addEventListener('click', () => {
            this.containerManager.refresh();
        });

        // Botón limpiar logs
        this.ui.elements.clearLogsBtn.addEventListener('click', () => {
            this.logManager.clearLogs();
        });

        // Botón pausar/reanudar logs
        this.ui.elements.stopLogsBtn.addEventListener('click', () => {
            const isPaused = this.logManager.togglePause();
            this.ui.updateStopButton(isPaused);
            
            if (isPaused) {
                this.socketManager.stopLogs();
            } else {
                const container = this.containerManager.getCurrentContainer();
                if (container) {
                    this.socketManager.watchLogs(container.id, this.logManager.getMaxLines());
                }
            }
        });

        // Botón descargar logs actuales
        this.ui.elements.downloadLogsBtn.addEventListener('click', () => {
            this.downloadManager.downloadCurrentLogs();
        });

        // Botón descargar logs completos
        this.ui.elements.downloadFullLogsBtn.addEventListener('click', () => {
            this.downloadManager.downloadFullLogs();
        });
    }

    /**
     * Obtener estado actual de la aplicación
     */
    getAppState() {
        return {
            isConnected: this.socketManager?.isSocketConnected() || false,
            currentContainer: this.containerManager?.getCurrentContainer() || null,
            logCount: this.logManager?.getLineCount() || 0,
            isPaused: this.logManager?.getPauseState() || false,
            containerCount: this.containerManager?.getAllContainers().length || 0
        };
    }

    /**
     * Cleanup recursos al cerrar
     */
    cleanup() {
        this.socketManager?.stopLogs();
        console.log('🧹 Aplicación limpiada');
    }

    /**
     * Exponer funciones de debugging globalmente
     */
    exposeDebugFunctions() {
        // Funciones de debugging globales
        window.DEBUG_LOGS = () => {
            console.log('🐛 === DEBUG FUNCTIONS ===');
            console.log('📊 debugState() - Estado del LogManager');
            console.log('📈 debugSocket() - Estado del SocketManager');
            console.log('📦 debugContainers() - Estado del ContainerManager');
            console.log('🔄 debugAll() - Estado completo de la aplicación');
        };

        window.debugState = () => this.logManager?.debugState();
        
        window.debugSocket = () => {
            if (this.socketManager) {
                console.group('🔌 Socket Manager State');
                console.log('Conectado:', this.socketManager.isConnected());
                console.log('Contenedor actual:', this.socketManager.currentContainer);
                console.log('Socket:', this.socketManager.socket);
                console.groupEnd();
            }
        };

        window.debugContainers = () => {
            if (this.containerManager) {
                console.group('📦 Container Manager State');
                console.log('Contenedores totales:', this.containerManager.allContainers?.length);
                console.log('Contenedores filtrados:', this.containerManager.filteredContainers?.length);
                console.log('Contenedor actual:', this.containerManager.currentContainer);
                console.groupEnd();
            }
        };

        window.debugAll = () => {
            console.group('🚀 === ESTADO COMPLETO DE LA APLICACIÓN ===');
            window.debugState();
            window.debugSocket();
            window.debugContainers();
            console.groupEnd();
        };

        console.log('🐛 Funciones de debugging disponibles: DEBUG_LOGS(), debugState(), debugSocket(), debugContainers(), debugAll()');
    }
}

// Inicializar aplicación
window.app = new App();

// Cleanup al cerrar la ventana
window.addEventListener('beforeunload', () => {
    window.app?.cleanup();
});

// Exportar para debug
window.App = App;
