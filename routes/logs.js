const express = require('express');
const router = express.Router();
const docker = require('../utils/docker');

// API para descargar logs completos del contenedor (últimos 30MB)
router.get('/:id/logs/download', async (req, res) => {
    try {
        const { id } = req.params;
        
        console.log(`📥 Descarga completa solicitada - Contenedor: ${id}`);
        
        const container = docker.getContainer(id);
        
        // Verificar que el contenedor existe
        const containerInfo = await container.inspect().catch(err => {
            throw new Error(`Contenedor ${id} no encontrado`);
        });
        
        // Obtener logs completos del contenedor (limitado por Docker a ~1M líneas)
        const logBuffer = await container.logs({
            stdout: true,
            stderr: true,
            timestamps: true
            // Sin 'tail' para obtener todos los logs disponibles
        });
        
        // Procesar el buffer de logs
        let logs = '';
        
        if (Buffer.isBuffer(logBuffer)) {
            // Dockerode devuelve buffer con headers de Docker
            let offset = 0;
            const chunks = [];
            
            while (offset < logBuffer.length) {
                // Cada mensaje tiene header de 8 bytes: [stream_type, 0, 0, 0, size]
                if (offset + 8 <= logBuffer.length) {
                    const messageLength = logBuffer.readUInt32BE(offset + 4);
                    
                    if (messageLength > 0 && offset + 8 + messageLength <= logBuffer.length) {
                        const messageData = logBuffer.slice(offset + 8, offset + 8 + messageLength);
                        chunks.push(messageData.toString());
                        offset += 8 + messageLength;
                    } else {
                        break;
                    }
                } else {
                    break;
                }
            }
            
            logs = chunks.join('');
        } else {
            logs = logBuffer.toString();
        }
        
        // Aplicar límite de 30MB - tomar los últimos logs si excede
        const maxSizeBytes = 30 * 1024 * 1024; // 30MB
        if (Buffer.byteLength(logs, 'utf8') > maxSizeBytes) {
            console.log(`⚠️ Logs exceden 30MB, tomando los últimos...`);
            
            // Dividir en líneas y tomar las últimas que quepan en 30MB
            const allLines = logs.split('\n');
            let selectedLines = [];
            let currentSize = 0;
            
            // Empezar desde el final y agregar líneas hasta llegar al límite
            for (let i = allLines.length - 1; i >= 0; i--) {
                const lineSize = Buffer.byteLength(allLines[i] + '\n', 'utf8');
                if (currentSize + lineSize > maxSizeBytes) {
                    break;
                }
                selectedLines.unshift(allLines[i]);
                currentSize += lineSize;
            }
            
            logs = selectedLines.join('\n');
        }
        
        const logLines = logs.split('\n').filter(line => line.trim());
        const finalSize = Buffer.byteLength(logs, 'utf8');
        
        // Respuesta con todos los logs
        const response = {
            containerName: containerInfo.Name.replace('/', ''),
            containerId: id,
            totalLines: logLines.length,
            sizeBytes: finalSize,
            sizeMB: Math.round(finalSize / 1024 / 1024 * 100) / 100,
            truncated: finalSize >= maxSizeBytes * 0.95, // Si está cerca del límite
            logs: logLines,
            timestamp: new Date().toISOString()
        };
        
        console.log(`📦 Descarga completa - ${logLines.length} líneas, ${response.sizeMB}MB`);
        res.json(response);
        
    } catch (error) {
        console.error('❌ Error en descarga completa:', error.message);
        res.status(500).json({ 
            error: 'Error en descarga completa de logs',
            details: error.message 
        });
    }
});

module.exports = router;
