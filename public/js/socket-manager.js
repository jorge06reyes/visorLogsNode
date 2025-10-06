/**
 * Gestión de conexiones Socket.IO
 */

class SocketManager {
    constructor(uiManager, logManager) {
        this.ui = uiManager;
        this.logManager = logManager;
        this.socket = null;
        this.isConnected = false;
        this.isReconnecting = false;
        this.initializeSocket();
    }

    /**
     * Inicializar Socket.IO con configuración robusta
     */
    initializeSocket() {
        this.socket = io(window.APP_CONFIG.socket);
        console.log('🔧 Socket.IO configurado con reconexión automática');
        this.setupEventListeners();
    }

    /**
     * Configurar listeners de eventos de socket
     */
    setupEventListeners() {
        // Conexión establecida
        this.socket.on('connect', () => {
            console.log('✅ Conectado al servidor - Socket ID:', this.socket.id);
            this.isConnected = true;
            this.hideReconnecting();
            
            if (this.isReconnecting) {
                this.ui.showModal('Conectado', 'Conexión restablecida con el servidor', 'success');
                this.isReconnecting = false;
            }
        });

        // Logs iniciales
        this.socket.on('initialLogs', (logs) => {
            console.log('📦 Logs iniciales recibidos:', logs.length, 'líneas');
            this.logManager.setInitialLogs(logs);
            this.hideReconnecting();
        });

        // Nuevo log individual (compatibilidad)
        this.socket.on('newLog', (logLine) => {
            this.logManager.addSingleLog(logLine);
            this.hideReconnecting();
        });

        // Nuevos logs en lote (optimizado)
        this.socket.on('newLogs', (logs) => {
            console.log('📦 Lote de logs recibido:', logs.length, 'líneas nuevas');
            this.logManager.addBatchLogs(logs);
            this.hideReconnecting();
        });

        // Error del servidor
        this.socket.on('error', (error) => {
            console.error('❌ Error del socket:', error);
            this.ui.showError(error);
            this.showReconnecting();
        });

        // Desconexión del servidor
        this.socket.on('disconnect', (reason) => {
            console.log('🔌 Desconectado del servidor:', reason);
            this.isConnected = false;
            this.ui.showDisconnected();
            this.ui.showModal('Desconectado', `Conexión perdida: ${reason}. Reintentando...`, 'warning');
        });

        // Intento de reconexión
        this.socket.on('connect_error', (error) => {
            console.error('🔌 Error de conexión:', error);
            this.ui.showDisconnected();
        });

        // Eventos de reconexión
        this.socket.on('reconnect', (attemptNumber) => {
            console.log('🔄 Reconectado después de', attemptNumber, 'intentos');
            this.isConnected = true;
            this.hideReconnecting();
        });

        this.socket.on('reconnect_attempt', (attemptNumber) => {
            console.log('🔄 Intento de reconexión #', attemptNumber);
            this.showReconnecting();
        });

        this.socket.on('reconnect_failed', () => {
            console.error('❌ Falló la reconexión');
            this.ui.showModal('Error de conexión', 'No se pudo reconectar al servidor', 'error');
        });
    }

    /**
     * Mostrar estado de reconexión
     */
    showReconnecting() {
        this.isReconnecting = true;
        this.ui.showReconnecting();
    }

    /**
     * Ocultar estado de reconexión
     */
    hideReconnecting() {
        if (this.isReconnecting) {
            this.isReconnecting = false;
            this.logManager.displayCurrentLogs();
        }
    }

    /**
     * Iniciar watch de logs para un contenedor
     */
    watchLogs(containerId, maxLines) {
        this.socket.emit('watchLogs', {
            containerId: containerId,
            maxLines: maxLines
        });
    }

    /**
     * Detener logs
     */
    stopLogs() {
        this.socket.emit('stopLogs');
    }

    /**
     * Verificar si está conectado
     */
    isSocketConnected() {
        return this.isConnected && this.socket && this.socket.connected;
    }
}

// Exportar globalmente
window.SocketManager = SocketManager;
