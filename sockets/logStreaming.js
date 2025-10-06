const docker = require('../utils/docker');
const { isContainerBlocked, shouldShowVerboseLogs, getBlockedContainerMessage } = require('../utils/anti-loop');
const selfDetection = require('../utils/self-detection');

// 🛡️ Estado global para evitar logs verbosos cuando hay clientes activos
let activeClientsCount = 0;

function setupLogStreaming(io) {
    io.on('connection', (socket) => {
        activeClientsCount++;
          // Solo logear conexiones si no hay muchos clientes (evitar spam)
        if (shouldShowVerboseLogs(activeClientsCount)) {
            console.log(`[SOCKET] Cliente conectado: ${socket.id} (${activeClientsCount} activos)`);
        }
        
        let logStream = null;
        let currentContainerId = null;
        let isActive = false;
        let reconnectTimeout = null;
        let logBuffer = [];
        let throttleTimeout = null;
          // Función para enviar logs en lote (throttling)
        function flushLogBuffer() {
            if (logBuffer.length > 0 && isActive) {                // Solo logear si no hay muchos clientes activos (evitar spam)
                if (shouldShowVerboseLogs(activeClientsCount)) {
                   // console.log(`[SOCKET:${socket.id}] Enviando ${logBuffer.length} logs en lote`);
                }
                socket.emit('newLogs', logBuffer);
                logBuffer = [];
            }
            throttleTimeout = null;
        }        // Agregar log al buffer con throttling inteligente
        function addLogToBuffer(logLine) {
            // Evitar duplicados (comparar con la última línea del buffer)
            const trimmedLine = logLine.trim();
            if (!trimmedLine) return; // Evitar líneas vacías
            
            // 🧠 FILTRADO INTELIGENTE: Aplicar filtros si es el propio contenedor
            const filteredLine = selfDetection.filterOwnContainerLogs(trimmedLine, currentContainerId);
            if (filteredLine === null) {
                // Log filtrado (verboso del propio contenedor)
                return;
            }
            
            const lineToAdd = filteredLine || trimmedLine;
            
            if (logBuffer.length > 0 && logBuffer[logBuffer.length - 1].trim() === lineToAdd.trim()) {
                // Solo logear duplicados si hay pocos clientes (evitar spam)
                if (shouldShowVerboseLogs(activeClientsCount)) {
                    console.log(`[SOCKET:${socket.id}] Log duplicado ignorado`);
                }
                return;
            }
            
            logBuffer.push(lineToAdd);
            
            // Primer log: crear timeout para envío
            if (logBuffer.length === 1 && !throttleTimeout) {
                throttleTimeout = setTimeout(flushLogBuffer, 100);
            }
            
            // Buffer lleno: enviar inmediatamente
            if (logBuffer.length >= 50) {
                clearTimeout(throttleTimeout);
                flushLogBuffer();
            }
        }

        // Limpiar recursos del socket
        function cleanup() {
            isActive = false;
            
            if (logStream) {
                console.log(`[SOCKET:${socket.id}] Limpiando stream para contenedor ${currentContainerId}`);
                logStream.destroy();
                logStream = null;
            }
            
            if (throttleTimeout) {
                clearTimeout(throttleTimeout);
                throttleTimeout = null;
            }
            
            if (reconnectTimeout) {
                clearTimeout(reconnectTimeout);
                reconnectTimeout = null;
            }
            
            logBuffer = [];        }        // Iniciar stream de logs con manejo robusto de errores
        async function startLogStream(containerId, linesToSend) {
            try {
                // 🛡️ PROTECCIÓN MEJORADA: Usar detección dinámica + filtrado
                const containerToInspect = docker.getContainer(containerId);
                const containerInfo = await containerToInspect.inspect().catch(() => null);
                
                if (selfDetection.isOwnContainer(containerId)) {
                    const ownInfo = selfDetection.getOwnContainerInfo();
                    console.log(`[SOCKET:${socket.id}] ℹ️ Solicitando logs del PROPIO contenedor (${ownInfo.shortId})`);
                    console.log(`[SOCKET:${socket.id}] ℹ️ Aplicando filtrado inteligente (solo errores y warnings)`);
                } else if (containerInfo && isContainerBlocked(containerInfo)) {
                    // Fallback al sistema anterior para contenedores hardcodeados
                    const containerName = containerInfo.Name?.replace('/', '') || containerId;
                    console.warn(`[SOCKET:${socket.id}] ⚠️ CONTENEDOR HARDCODEADO BLOQUEADO: ${containerName}`);
                    socket.emit('error', getBlockedContainerMessage(containerName));
                    return;
                }
                
                // Limpiar stream anterior
                if (logStream) {
                    console.log(`[SOCKET:${socket.id}] Destruyendo stream anterior para contenedor ${currentContainerId}`);
                    logStream.destroy();
                    logStream = null;
                }
                
                // Reinicializar estado
                logBuffer = [];
                if (throttleTimeout) {
                    clearTimeout(throttleTimeout);
                    throttleTimeout = null;
                }
                
                currentContainerId = containerId;
                isActive = true;
                console.log(`[SOCKET:${socket.id}] Iniciando stream para contenedor ${containerId} (${linesToSend} líneas)`);

                const container = docker.getContainer(containerId);
                
                // Obtener logs iniciales
                const logs = await container.logs({
                    stdout: true,
                    stderr: true,
                    tail: linesToSend,
                    timestamps: true
                });
                
                const logLines = logs.toString().split('\n').filter(line => line.trim());
                socket.emit('initialLogs', logLines);
                console.log(`[SOCKET:${socket.id}] Enviadas ${logLines.length} líneas iniciales`);                // Abrir stream en modo follow (solo nuevos logs)
                logStream = await container.logs({
                    stdout: true,
                    stderr: true,
                    follow: true,
                    timestamps: true,
                    tail: 0  // Solo logs nuevos, no históricos
                });
                
                console.log(`[SOCKET:${socket.id}] Stream follow abierto para contenedor ${containerId}`);

                // Eventos del stream
                logStream.on('data', (chunk) => {
                    try {
                        const logLine = chunk.toString().trim();
                        if (logLine && isActive) {
                            addLogToBuffer(logLine);
                        }
                    } catch (error) {
                        console.error(`[SOCKET:${socket.id}] Error procesando chunk:`, error);
                    }
                });

                logStream.on('error', (error) => {
                    console.error(`[SOCKET:${socket.id}] Error en stream:`, error.message);
                    socket.emit('error', 'Error leyendo logs del contenedor');
                    attemptReconnect();
                });
                
                logStream.on('end', () => {
                    console.log(`[SOCKET:${socket.id}] Stream terminado (end)`);
                    attemptReconnect();
                });
                
                logStream.on('close', () => {
                    console.log(`[SOCKET:${socket.id}] Stream cerrado (close)`);
                    attemptReconnect();
                });
                
            } catch (error) {
                console.error(`[SOCKET:${socket.id}] Error configurando logs:`, error.message);
                socket.emit('error', 'Error configurando logs del contenedor');
                attemptReconnect();
            }
        }        // Reintentar conexión con backoff exponencial
        function attemptReconnect() {
            if (!isActive || !currentContainerId) return;
            
            if (reconnectTimeout) clearTimeout(reconnectTimeout);
            
            reconnectTimeout = setTimeout(() => {
                console.log(`[SOCKET:${socket.id}] 🔄 Reintentando stream para ${currentContainerId} (solo nuevos logs)`);
                startLogStreamFollowOnly(currentContainerId); // Solo nuevos logs, sin repetir iniciales
            }, 1000);
        }
        
        // Función para abrir solo el stream de follow (sin logs iniciales)
        async function startLogStreamFollowOnly(containerId) {
            try {
                // Limpiar stream anterior
                if (logStream) {
                    logStream.destroy();
                    logStream = null;
                }
                
                console.log(`[SOCKET:${socket.id}] Abriendo stream follow-only para contenedor ${containerId}`);
                
                const container = docker.getContainer(containerId);
                
                // Solo stream de follow, sin logs históricos
                logStream = await container.logs({
                    stdout: true,
                    stderr: true,
                    follow: true,
                    timestamps: true,
                    tail: 0  // Solo logs nuevos
                });
                
                // Eventos del stream (igual que antes)
                logStream.on('data', (chunk) => {
                    try {
                        const logLine = chunk.toString().trim();
                        if (logLine && isActive) {
                            addLogToBuffer(logLine);
                        }
                    } catch (error) {
                        console.error(`[SOCKET:${socket.id}] Error procesando chunk:`, error);
                    }
                });

                logStream.on('error', (error) => {
                    console.error(`[SOCKET:${socket.id}] Error en stream:`, error.message);
                    socket.emit('error', 'Error leyendo logs del contenedor');
                    attemptReconnect();
                });
                
                logStream.on('end', () => {
                    console.log(`[SOCKET:${socket.id}] Stream terminado (end)`);
                    attemptReconnect();
                });
                
                logStream.on('close', () => {
                    console.log(`[SOCKET:${socket.id}] Stream cerrado (close)`);
                    attemptReconnect();
                });
                
            } catch (error) {
                console.error(`[SOCKET:${socket.id}] Error en follow-only stream:`, error.message);
                attemptReconnect();
            }
        }// Event handlers para socket
        socket.on('watchLogs', async (data) => {
            const { containerId, maxLines } = data;
            const linesToSend = typeof maxLines === 'number' ? maxLines : 100;
            console.log(`[SOCKET:${socket.id}] watchLogs recibido para contenedor ${containerId} (${linesToSend} líneas)`);
            startLogStream(containerId, linesToSend);
        });

        socket.on('stopLogs', () => {
            console.log(`[SOCKET:${socket.id}] stopLogs recibido`);
            cleanup();
        });        socket.on('disconnect', () => {
            activeClientsCount = Math.max(0, activeClientsCount - 1);
              if (shouldShowVerboseLogs(activeClientsCount)) {
                console.log(`[SOCKET] Cliente desconectado: ${socket.id} (${activeClientsCount} activos)`);
            }
            cleanup();
        });
    });
}

module.exports = setupLogStreaming;
