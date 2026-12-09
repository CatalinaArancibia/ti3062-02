# App del caso · Registro de pagos de permiso de circulación (TI3062-02)

Aplicación PHP 8.5 + MariaDB 11.8 desplegada en AWS EC2:
- **web-02** (subred pública 10.2.1.0/24): Apache 2.4 + PHP
- **bd-02** (subred privada 10.2.2.0/24): MariaDB, sin salida a Internet

## Estructura y despliegue
| Carpeta | Destino en el servidor |
|---|---|
| `html/` | `/var/www/html` (web-02, desplegado por `dev02`) |
| `app02/` | `/var/www/app02` (fuera del webroot) |
| `sql/` | Se ejecuta en bd-02 (`esquema` → `carga_inicial` → `migracion_login`) |

## Seguridad implementada
- Login en dos pasos: contraseña (bcrypt costo 12) + TOTP (RFC 6238)
- Roles de aplicación: administrador, operador de Rentas, auditor (NIST AC-5, AC-6)
- Bloqueo de cuenta al 5.º intento fallido; desbloqueo solo por administrador (AC-7)
- Bitácora de eventos `eventos_app` (AU-2, AU-3)
- PDO con consultas preparadas, token CSRF, escape XSS, CSP `default-src 'self'`
- Usuario de BD `app02@10.2.1.110` con mínimo privilegio: SELECT + INSERT solo en `pagos_permiso` y `eventos_app`

## Credenciales fuera del código
La conexión lee `/etc/app02/db.env` (root:www-data, 640), que **no está versionado**.
Los usuarios de la app se crean con `app02/herramientas/crear_usuario_app.php` (solo CLI).

## Datos
300 vehículos y 574 pagos **seudonimizados** (IDs `V000001`…), sin patentes reales (Ley 21.719).