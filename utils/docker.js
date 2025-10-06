const Docker = require('dockerode');

// Configurar Docker con auto-detection como Dozzle
const docker = new Docker({
    socketPath: process.env.DOCKER_SOCKET || '/var/run/docker.sock'
});

// Validar conexión Docker al inicializar
async function validateDockerConnection() {
    try {
        await docker.info();
        console.log('✅ Conexión a Docker validada');
        return true;
    } catch (error) {
        console.error('❌ Error conectando a Docker:', error.message);
        return false;
    }
}

// Exportar instancia y validador
module.exports = docker;
module.exports.validateConnection = validateDockerConnection;
