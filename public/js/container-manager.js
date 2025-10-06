/**
 * Gestión de contenedores y su lista
 */

class ContainerManager {
    constructor(uiManager) {
        this.ui = uiManager;
        this.allContainers = [];
        this.filteredContainers = [];
        this.currentContainer = null;
        this.searchInput = null;
        this.containersCounter = null;
        
        this.setupSearchAndCounter();
    }

    /**
     * Configurar buscador y contador de contenedores
     */
    setupSearchAndCounter() {
        // Crear input de búsqueda si no existe
        if (!document.getElementById('containerSearch')) {
            this.searchInput = document.createElement('input');
            this.searchInput.id = 'containerSearch';
            this.searchInput.type = 'text';
            this.searchInput.placeholder = 'Buscar contenedor...';
            this.searchInput.className = 'container-search';
            this.searchInput.setAttribute('aria-label', 'Buscar contenedor');
            
            this.ui.elements.containersList.parentNode.insertBefore(
                this.searchInput, 
                this.ui.elements.containersList
            );
        } else {
            this.searchInput = document.getElementById('containerSearch');
        }

        // Crear contador si no existe
        if (!document.getElementById('containersCounter')) {
            this.containersCounter = document.createElement('div');
            this.containersCounter.id = 'containersCounter';
            this.containersCounter.className = 'containers-counter';
            
            this.ui.elements.containersList.parentNode.insertBefore(
                this.containersCounter, 
                this.ui.elements.containersList.nextSibling
            );
        } else {
            this.containersCounter = document.getElementById('containersCounter');
        }

        // Evento de búsqueda con debounce
        this.searchInput.addEventListener('input', 
            Utils.debounce(() => this.filterContainers(), 300)
        );
    }

    /**
     * Cargar contenedores desde la API
     */
    async loadContainers() {
        try {
            this.ui.elements.containersList.innerHTML = '<div class="loading">Cargando contenedores...</div>';
            
            const apiUrl = window.APP_CONFIG.basePath + '/api/containers';
            console.log('🔍 Llamando a API:', apiUrl);
            
            const response = await fetch(apiUrl);
            console.log('🔍 Response status:', response.status);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const containers = await response.json();
            console.log('🔍 Contenedores recibidos:', containers);
            
            this.allContainers = containers;
            this.filteredContainers = containers;
            this.renderContainersList();
            this.updateContainersCounter();
            
        } catch (error) {
            console.error('❌ Error cargando contenedores:', error);
            this.ui.elements.containersList.innerHTML = 
                `<div class="loading">Error cargando contenedores: ${error.message}</div>`;
            this.ui.showModal('Error', `Error cargando contenedores: ${error.message}`, 'error');
        }
    }

    /**
     * Filtrar contenedores por búsqueda
     */
    filterContainers() {
        const search = this.searchInput.value.trim().toLowerCase();
        this.filteredContainers = this.allContainers.filter(container => 
            container.name.toLowerCase().includes(search) ||
            container.image.toLowerCase().includes(search)
        );
        this.renderContainersList();
        this.updateContainersCounter();
    }

    /**
     * Renderizar lista de contenedores
     */
    renderContainersList() {
        this.ui.elements.containersList.innerHTML = '';
        
        if (this.filteredContainers.length === 0) {
            this.ui.elements.containersList.innerHTML = 
                '<div class="no-logs">No hay contenedores que coincidan</div>';
            return;
        }
        
        this.filteredContainers.forEach(container => {
            const containerEl = this.createContainerElement(container);
            this.ui.elements.containersList.appendChild(containerEl);
        });
    }    /**
     * Crear elemento DOM para un contenedor
     */
    createContainerElement(container) {
        const div = document.createElement('div');
        div.className = 'container-item';
        div.dataset.containerId = container.id;          // 🛡️ PROTECCIÓN MEJORADA: Permitir logs del propio contenedor con filtrado
        const isOwnContainer = AntiLoop.isContainerBlocked(container);
        
        if (isOwnContainer) {
            div.classList.add('own-container');
            div.title = 'Logs del propio contenedor (filtrados - solo errores y warnings)';
        }
          div.innerHTML = `
            <div class="container-name">${Utils.escapeHtml(container.name)}${isOwnContainer ? ' 🔍' : ''}</div>
            <div class="container-image">${Utils.escapeHtml(container.image)}</div>
            <div class="container-status status-${container.state.toLowerCase()}">${Utils.escapeHtml(container.status)}</div>
        `;
        
        // Agregar click listener para todos los contenedores
        if (!isOwnContainer) {
            div.addEventListener('click', () => this.selectContainer(container));
        } else {
            // Para el propio contenedor, permitir seleccionar pero con advertencia
            div.addEventListener('click', () => {
                this.selectContainer(container);
                if (this.ui && this.ui.showModal) {
                    this.ui.showModal(
                        'Logs filtrados', 
                        'Este es el propio contenedor del visor. Los logs verbosos están filtrados para evitar bucles infinitos. Solo se muestran errores, warnings y logs importantes.',
                        'warning'
                    );
                }
            });
        }
        
        return div;
    }

    /**
     * Seleccionar un contenedor
     */
    selectContainer(container) {
        // Actualizar UI visual
        document.querySelectorAll('.container-item').forEach(el => {
            el.classList.remove('active');
        });
        
        const containerEl = document.querySelector(`[data-container-id="${container.id}"]`);
        if (containerEl) {
            containerEl.classList.add('active');
        }
        
        this.currentContainer = container;
        this.ui.updateCurrentContainer(container);
        
        console.log('📦 Contenedor seleccionado:', container.name);
        
        // Notificar a los managers que hay un nuevo contenedor
        if (this.onContainerSelected) {
            this.onContainerSelected(container);
        }
    }

    /**
     * Actualizar contador de contenedores
     */
    updateContainersCounter() {
        if (this.containersCounter) {
            this.containersCounter.innerHTML = `
                <span style="font-weight:500;">Contenedores:</span> 
                <span style="color:#63b3ed;font-weight:600;">${this.filteredContainers.length}</span> 
                <span style="color:#718096;">/ ${this.allContainers.length}</span>
            `;
        }
    }

    /**
     * Obtener contenedor actual
     */
    getCurrentContainer() {
        return this.currentContainer;
    }

    /**
     * Verificar si hay un contenedor seleccionado
     */
    hasSelectedContainer() {
        return this.currentContainer !== null;
    }

    /**
     * Obtener todos los contenedores
     */
    getAllContainers() {
        return this.allContainers;
    }

    /**
     * Obtener contenedores filtrados
     */
    getFilteredContainers() {
        return this.filteredContainers;
    }

    /**
     * Establecer callback para selección de contenedor
     */
    onContainerSelect(callback) {
        this.onContainerSelected = callback;
    }

    /**
     * Refrescar lista de contenedores
     */
    async refresh() {
        await this.loadContainers();
    }
}

// Exportar globalmente
window.ContainerManager = ContainerManager;
