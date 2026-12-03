# Projection Mapping

**Sistema de proyección multimedia con calibración geométrica y control remoto desde dispositivos móviles.**

![Estado](https://img.shields.io/badge/estado-en%20desarrollo-2478F5)
![TypeScript](https://img.shields.io/badge/TypeScript-monorepo-3178C6?logo=typescript&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-Expo-000020?logo=expo&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-WebGL-111111?logo=threedotjs&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-tiempo%20real-010101?logo=socketdotio&logoColor=white)

Projection Mapping permite preparar proyectos audiovisuales, administrar imágenes y videos, definir superficies de proyección mediante cuatro vértices y controlar su representación en tiempo real desde una aplicación móvil. La solución integra un **controlador móvil**, un **servidor API** y un **reproductor web**, vinculados mediante sesiones de proyección.

> **Estado del proyecto:** prototipo funcional en desarrollo. Las funcionalidades descritas como implementadas se basan en el código del repositorio; la compatibilidad y el rendimiento finales dependen del dispositivo, navegador y entorno de ejecución.

## Contenido

- [Características](#características)
- [Arquitectura](#arquitectura)
- [Tecnologías](#tecnologías)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Requisitos previos](#requisitos-previos)
- [Instalación y configuración](#instalación-y-configuración)
- [Ejecución local](#ejecución-local)
- [Flujo de uso](#flujo-de-uso)
- [Formatos y límites actuales](#formatos-y-límites-actuales)
- [Comprobaciones de desarrollo](#comprobaciones-de-desarrollo)
- [Limitaciones y trabajo pendiente](#limitaciones-y-trabajo-pendiente)
- [Seguridad](#seguridad)

## Características

### Proyectos y recursos multimedia
- Registro e inicio de sesión de usuarios.
- Creación y administración de proyectos de proyección.
- Biblioteca de recursos multimedia por proyecto.
- Carga, consulta, cambio de nombre y eliminación de imágenes o videos.
- Generación de miniaturas de video mediante FFmpeg.

### Superficies y calibración
- Creación de superficies cuadriláteras con vértices **TL, TR, BR y BL**.
- Modificación interactiva de coordenadas normalizadas.
- Ajustes de visibilidad, opacidad y orden de renderizado.
- Cuadrícula de calibración con actualización geométrica.
- Sincronización de cambios durante el arrastre de vértices mediante Socket.IO.

### Sesiones y proyección
- Emparejamiento del reproductor mediante código temporal de **seis dígitos**, válido durante **cinco minutos**.
- Modos **Calibración** y **Proyección**, seleccionables desde el controlador móvil.
- Recuperación de la sesión y sincronización del modo cuando se restablece la conexión, dentro de las condiciones admitidas por la implementación.
- Visualización de imágenes y videos sobre superficies ajustables mediante Three.js.
- Ajuste del área de renderizado al tamaño del contenedor.
- Accesos desde la pantalla **Sesiones** para seleccionar superficies y navegar al editor, a la asignación multimedia y a la biblioteca de recursos.

## Arquitectura

```mermaid
flowchart LR
    M["Mobile<br/>React Native + Expo"]
    A["API / Backend<br/>Express + Socket.IO"]
    D[("MariaDB")]
    F[("Archivos multimedia")]
    P["Player web<br/>Three.js + Vite"]

    M <-->|"HTTP / REST"| A
    M <-->|"Socket.IO"| A
    P <-->|"HTTP / REST + Socket.IO"| A
    A <--> D
    A <--> F
```

**Mobile** administra proyectos y recursos, configura superficies y funciona como controlador remoto. **Backend** valida credenciales y operaciones, gestiona sesiones y metadatos, y distribuye eventos en tiempo real. **Player** recibe la escena y renderiza las superficies mediante WebGL.

Las coordenadas se expresan de manera normalizada entre `0` y `1`, lo que permite trabajar con distintas resoluciones del área de proyección. Los cambios geométricos emitidos durante el arrastre son temporales; la persistencia de las coordenadas se realiza mediante la API REST.

## Tecnologías

| Módulo | Tecnologías principales |
| --- | --- |
| Mobile | React Native, Expo, Expo Router, TypeScript |
| Backend | Node.js, Express, Socket.IO, TypeScript |
| Player | Three.js, WebGL, Vite, TypeScript |
| Base de datos | MariaDB / MySQL |
| Multimedia | Sharp, FFmpeg, FFprobe |
| Validación | Zod |
| Autenticación | JWT, Argon2, tokens de actualización |
| Organización | npm workspaces |

## Estructura del repositorio

```text
projection-mapping/
├── apps/
│   ├── mobile/           # Aplicación de control móvil
│   └── player/           # Reproductor web basado en Three.js
├── packages/
│   ├── server/           # API REST, Socket.IO y persistencia
│   │   ├── sql/          # Esquema SQL incluido en el repositorio
│   │   ├── src/
│   │   └── storage/      # Recursos multimedia locales
│   └── shared/           # Tipos, contratos, constantes y esquemas
├── package.json
└── README.md
```

## Requisitos previos

- **Node.js** y **npm** compatibles con las versiones de Expo y Vite declaradas en el proyecto; se recomienda una versión reciente de Node.js 22.
- **MariaDB o MySQL**, por ejemplo mediante XAMPP para desarrollo local.
- Un navegador moderno con soporte WebGL para el reproductor.
- Un teléfono Android para probar el controlador móvil, o un entorno de ejecución Expo compatible.
- Dispositivos conectados a la misma red local cuando se utiliza una dirección IP privada.
- Espacio disponible en disco para los recursos multimedia.

## Instalación y configuración

### 1. Clonar el repositorio e instalar dependencias

```bash
git clone https://github.com/FiniteMusic/Projection_mapping.git
cd Projection_mapping
npm install
```

### 2. Compilar los contratos compartidos

El proyecto utiliza `@projection/shared` como dependencia de los demás módulos. Después de modificar sus tipos o esquemas, es necesario regenerar `dist`.

```bash
npm run build:shared
```

### 3. Preparar la base de datos

Crea la base de datos `projection_mapping` en MariaDB y revisa el archivo:

```text
packages/server/sql/001_initial_schema.sql
```

**Advertencia de configuración:** el script SQL incluido es una versión inicial y puede no reflejar todos los cambios posteriores del sistema de autenticación y sesiones. Antes de usarlo en una instalación nueva, verifica que existan las columnas y tablas requeridas por los repositorios de datos actuales; no se debe asumir que este único archivo constituye una migración completa.

### 4. Configurar el backend

Crea o ajusta `packages/server/.env` para tu entorno **sin publicar credenciales**:

```dotenv
PORT=3000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=projection_mapping

JWT_ACCESS_SECRET=replace-with-a-random-secret-of-at-least-32-characters
JWT_PLAYER_SECRET=replace-with-another-random-secret-of-at-least-32-characters
```

Utiliza secretos aleatorios diferentes, evita los valores de ejemplo y configura los permisos de tu base de datos de acuerdo con el entorno.

### 5. Configurar Mobile

Crea `apps/mobile/.env.local` y sustituye la dirección por la IP local del equipo donde se ejecuta Backend:

```dotenv
EXPO_PUBLIC_API_URL=http://192.168.1.100:3000
```

> `localhost` dentro del teléfono hace referencia al propio teléfono, no a la computadora que ejecuta el servidor.

### 6. Configurar Player

En `apps/player/.env.development`:

```dotenv
VITE_SERVER_URL=http://localhost:3000
```

Si el reproductor se ejecuta en otra computadora de la red, utiliza la dirección accesible del backend en lugar de `localhost`.

## Ejecución local

Inicia MariaDB y abre **tres terminales** desde la raíz del repositorio.

**Terminal 1 — Backend**

```bash
npm run dev -w @projection/server
```

**Terminal 2 — Reproductor web**

```bash
npm run dev -w @projection/player
```

Abre la dirección local que indique Vite en la terminal.

**Terminal 3 — Aplicación móvil**

```bash
npm run start -w mobile
```

Sigue las instrucciones de Expo para abrir la aplicación en el dispositivo de pruebas. Si necesitas limpiar la caché:

```bash
npm run start -w mobile -- --clear
```

Para comprobar que el backend responde:

```text
GET http://localhost:3000/api/health
```

## Flujo de uso

1. Inicia sesión en la aplicación móvil y crea un proyecto.
2. Agrega imágenes o videos a la biblioteca del proyecto.
3. Crea una o más superficies y asigna un recurso multimedia a cada una.
4. Abre el reproductor web para generar el código temporal de emparejamiento.
5. En **Mobile → Sesiones**, selecciona el proyecto e introduce el código.
6. Desde la sesión vinculada, selecciona **Calibración** y modifica los cuatro vértices de la superficie. Guarda los cambios para conservarlos.
7. Selecciona **Proyección** para mostrar el contenido multimedia con la geometría configurada.
8. Utiliza los accesos directos de **Sesiones** para abrir el editor geométrico, cambiar recursos o acceder a la biblioteca.
9. Al terminar, utiliza **Finalizar sesión** para cerrar la vinculación.

## Formatos y límites actuales

Los límites siguientes corresponden a la configuración presente en el código revisado, no a las ampliaciones planeadas.

| Recurso | Formato admitido | Tamaño máximo |
| --- | --- | --- |
| Imagen | JPG / JPEG, PNG, WebP | 20 MiB |
| Video | MP4 con códec H.264 | 100 MiB |

El esquema también establece una duración máxima de video de **600 segundos (10 minutos)** y una dimensión máxima de **8192 píxeles** por eje.

El servidor inspecciona los archivos antes de aceptarlos; una extensión `.mp4` por sí sola no garantiza que su códec sea compatible.

## Comprobaciones de desarrollo

```bash
# Compilar Shared
npm run build:shared

# Validar tipos de Shared
npm run typecheck:shared

# Ejecutar las pruebas del paquete Shared
npm run test:shared

# Validar Backend
npm run typecheck -w @projection/server

# Validar Player
npm run typecheck -w @projection/player

# Validar Mobile
npm exec -w mobile -- tsc --noEmit
```

## Limitaciones y trabajo pendiente

El sistema se encuentra en desarrollo. Entre las mejoras identificadas se encuentran:

- **Proyección sobre objetos tridimensionales (3D Mapping):** incorporar soporte para modelos tridimensionales, superficies irregulares y geometrías complejas, incluyendo la calibración espacial, la transformación de perspectiva y la adaptación del contenido multimedia a objetos físicos.
- Ampliar los formatos de entrada de video y admitir archivos de hasta **1 GB**, con conversión selectiva mediante FFmpeg.
- Incorporar reproducción progresiva para evitar descargar videos grandes completamente antes de reproducirlos.
- Mostrar progreso separado para transferencia y procesamiento multimedia.
- Completar la recuperación y administración de sesiones activas cuando se pierde la referencia almacenada en Mobile.
- Revisar y consolidar las migraciones SQL para instalaciones desde cero.
- Completar pruebas de rendimiento, recuperación ante fallos y despliegue en distintos dispositivos.

Estas mejoras **no deben interpretarse como funcionalidades ya implementadas**.

## Seguridad

- No publiques contraseñas de la base de datos, claves JWT ni archivos `.env` con credenciales reales.
- Mantén las variables de entorno locales fuera del control de versiones y utiliza archivos de ejemplo sin secretos.
- No expongas el servidor de desarrollo a Internet sin revisar CORS, autenticación, configuración de red y almacenamiento.
- Los archivos multimedia se almacenan en el servidor, mientras que sus metadatos se gestionan en la base de datos.
- Antes de utilizar el sistema en producción, revisa las medidas de seguridad, los límites de carga y el procedimiento de respaldo.

---

**Repositorio:** [FiniteMusic/Projection_mapping](https://github.com/FiniteMusic/Projection_mapping)

Proyecto de desarrollo de software orientado a la calibración geométrica y proyección de contenido multimedia controlada desde dispositivos móviles.
