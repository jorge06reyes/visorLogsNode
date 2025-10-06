const express = require('express');
const router = express.Router();
const docker = require('../utils/docker');

// API para listar contenedores activos
router.get('/', async (req, res) => {
    try {
        console.log('🐳 Listando contenedores...');
        
        // Verificar conexión Docker
        await docker.info().catch(err => {
            console.error('❌ Error conectando a Docker:', err.message);
            throw new Error('No se puede conectar al daemon de Docker');
        });
        
        console.log('✅ Conectado a Docker Engine');
        
        const containers = await docker.listContainers({ all: false });
        console.log(`📦 Encontrados ${containers.length} contenedores activos`);
        
        const containerInfo = containers.map(container => ({
            id: container.Id.substring(0, 12),
            name: container.Names[0].replace('/', ''),
            image: container.Image,
            status: container.Status,
            state: container.State
        }));
        
        res.json(containerInfo);
        
    } catch (error) {
        console.error('❌ Error obteniendo contenedores:', error.message);
        res.status(500).json({ 
            error: 'Error obteniendo contenedores',
            details: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

module.exports = router;
