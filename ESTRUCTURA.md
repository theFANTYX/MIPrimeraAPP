# Dónde está cada cosa

backend/
- main.py: arranca la app
- esquemas.py: datos que se reciben
- nucleo/: configuración y base de datos
- modelos/: tablas
- rutas/: las direcciones /api/... (una por tema)
- servicios/: lógica (promedios, Google, permisos)

frontend/src/
- main.jsx: arranque
- App.jsx: pantalla principal
- pantallas/: materia e importación
- componentes/: piezas reutilizables
- api.js, util.js, estilo.css

Recorrido de una acción: pantalla -> api.js -> rutas -> servicios -> modelos (base de datos).
