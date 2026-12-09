# ti3062-02 · Proyecto Integrador de Seguridad Cloud

Sistema web de gestión y planificación del Proyecto Integrador de Seguridad en Infraestructura Cloud y Redes (Evaluación 4) de **TI3062 Gestión de Seguridad de la Información**. Reemplaza al informe tradicional: registra todo el proyecto y genera el documento técnico en PDF desde los datos.

**Autora:** Catalina Arancibia · **N° de lista:** 02 · **Docente:** Daniel Ruz Moreno · INACAP La Serena

## Enlaces

- **Sistema de gestión (Cloudflare Pages):** https://ti3062-02.pages.dev
- **Repositorio:** https://github.com/CatalinaArancibia/ti3062-02
- **App del caso (AWS EC2, servidor web-02):** http://18.209.181.66

## ¿Qué contiene este repositorio?

El repositorio reúne las dos partes del proyecto:

1. **Sistema de gestión** (carpeta raíz). Aplicación web publicada en Cloudflare Pages que planifica, documenta y valida el proyecto, y genera el informe PDF a partir de los datos.
2. **App del caso** (carpeta `app-caso/`). Aplicación PHP + MariaDB desplegada en AWS EC2 para el Departamento de Rentas: registro de pagos de permisos de circulación. Su código se guarda aquí, pero **no se ejecuta en Cloudflare**; el archivo `_redirects` bloquea esa ruta.

### Carpetas y archivos

- `index.html`, `css/`, `js/` → sistema de gestión (HTML, CSS y JavaScript, sin dependencias externas)
  - `js/store.js` datos y persistencia · `js/app.js` navegación · `js/ui.js` editor genérico de tablas · `js/modulos/` un archivo por módulo
- `data/proyecto-02.json` → datos del proyecto, fuente del sistema y del PDF
- `app-caso/` → código de la app desplegada en EC2 (detalles en `app-caso/README.md`)
- `evidencias/` → capturas de pantalla (E01, E02…) y bitácora de implementación
- `_redirects` → impide que Cloudflare publique la carpeta `app-caso/`
- `.gitignore` → excluye llaves, credenciales y datos originales

## Instrucciones de uso

1. Abre https://ti3062-02.pages.dev. El sistema carga los datos de `data/proyecto-02.json`.
2. Navega por los módulos del menú izquierdo. En cada tabla puedes **Agregar**, **Editar** o eliminar (✕) registros.
3. Los cambios se guardan automáticamente en el navegador. La cabecera indica de dónde vienen los datos (repositorio o navegador) y la fecha del último cambio.
4. **Exportar JSON** descarga el proyecto completo como `proyecto-02.json`. Para versionarlo, reemplaza el archivo en `data/` y haz commit.
5. **Importar JSON** restaura el proyecto completo desde un archivo exportado (por ejemplo, el del repositorio).
6. **Cargar JSON del repo** descarta los cambios del navegador y vuelve a los datos publicados.
7. En **Documento PDF**, presiona **Generar PDF** y elige *Guardar como PDF* (A4, con gráficos de fondo). El documento se arma en ese momento con los datos actuales: si se modifica un dato y se vuelve a generar, el PDF refleja el cambio.

### Probarlo en tu computador

El navegador no permite leer el JSON abriendo `index.html` con doble clic, así que se necesita un servidor local:

```
python -m http.server 8000
```

Luego abre http://localhost:8000.

## Módulos del sistema de gestión

- **Panel:** resumen del avance, tareas y hallazgos.
- **Planificación:** tareas T01 a T18 con estado y fechas.
- **Problemática:** el caso del Departamento de Rentas y sus riesgos.
- **Cloud / multicloud:** comparación de proveedores y costos.
- **NIST:** controles NIST SP 800-53 aplicados.
- **Bitácora:** registro de implementación con rol, tarea y control NIST.
- **Validación:** pruebas P1 a P8, incidente y hallazgos.
- **Documento PDF:** genera el informe (secciones 0 a 7) desde los datos.

## ¿Cómo se guardan los datos?

- Al abrir el sistema se cargan los datos de `data/proyecto-02.json`.
- Los cambios hechos en el navegador se guardan en el propio navegador (`localStorage`). Si esa copia es más reciente que la del repositorio, se usa la del navegador.
- Para guardar los cambios en el repositorio: **Exportar JSON** → reemplazar `data/proyecto-02.json` → commit y push.

## Arquitectura de la app del caso (AWS, región us-east-1)

- **Red VPC-02** (10.2.0.0/16), con una subred pública (10.2.1.0/24) y una subred privada (10.2.2.0/24).
- **Servidor web-02** (subred pública): Apache 2.4 + PHP 8.5, con IP elástica.
- **Servidor bd-02** (subred privada): MariaDB 11.8, sin IP pública ni salida a Internet. Solo acepta conexiones desde web-02.
- Ambos con Ubuntu 26.04 LTS, tipo t3.micro e IMDSv2 obligatorio.

## Controles de seguridad principales

- **Segmentación de red:** la subred privada no tiene ruta a Internet y los grupos de seguridad solo abren lo necesario. *(NIST SC-7, AC-4)*
- **Separación de funciones:** roles de administración, desarrollo y auditoría, tanto en el sistema operativo como en la app. *(NIST AC-5, AC-6)*
- **Acceso SSH:** llave ED25519 + código TOTP, sin contraseñas ni acceso root; a bd-02 solo se llega pasando por web-02 (ProxyJump). *(NIST IA-2(1), AC-17)*
- **Inicio de sesión en la app:** contraseña cifrada con bcrypt + código TOTP; la cuenta se bloquea al 5.º intento fallido. *(NIST IA-2, AC-7)*
- **Mínimo privilegio en la base de datos:** el usuario `app02` solo puede leer (SELECT) e insertar (INSERT). *(NIST AC-6)*
- **Registro y auditoría:** bitácora de eventos en la app, uso de sudo registrado y auditd en ambos servidores. *(NIST AU-2, AU-3, AU-6)*
- **Cifrado en reposo:** el volumen de respaldos está cifrado con LUKS2 (aes-xts, argon2id). *(NIST SC-28(1))*
- **Protección de datos personales:** los vehículos están seudonimizados, sin patentes reales (Ley 21.719). *(NIST PT-2)*

## Lo que NO está en este repositorio (a propósito)

Por seguridad, nunca se suben:

- llaves SSH ni archivos `.pem`;
- el archivo de credenciales de la base de datos (`/etc/app02/db.env`, que solo existe en el servidor);
- contraseñas, secretos TOTP ni códigos QR;
- frases de cifrado LUKS;
- el archivo CSV original con patentes reales.

El `.gitignore` los excluye y el código de la app lee las credenciales directamente desde el servidor.

## Convención de commits

Los mensajes de commit siguen [Conventional Commits](https://www.conventionalcommits.org/es/):

- `feat:` nueva funcionalidad
- `fix:` corrección de un error
- `docs:` documentación
- `style:` estilo visual
- `chore:` mantenimiento y configuración

Lo que va entre paréntesis indica la parte del proyecto, por ejemplo `feat(app-caso):`.
