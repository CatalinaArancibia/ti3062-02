<?php
// db.php - conexión a la base de datos (fuera de la carpeta pública /var/www/html).
// Las credenciales se leen de /etc/app02/db.env, que no está en el repositorio.

date_default_timezone_set('America/Santiago');

function cabeceras_seguridad(): void {
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header("Content-Security-Policy: default-src 'self'");
}

function conexion(): PDO {
    $cfg = parse_ini_file('/etc/app02/db.env', false, INI_SCANNER_RAW);
    if ($cfg === false) {
        http_response_code(500);
        exit('Configuración no disponible.');
    }
    $dsn = "mysql:host={$cfg['DB_HOST']};dbname={$cfg['DB_NAME']};charset=utf8mb4";
    return new PDO($dsn, $cfg['DB_USER'], $cfg['DB_PASS'], [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
}

// Escapa texto antes de mostrarlo en HTML (evita XSS).
function e($valor): string {
    return htmlspecialchars((string) $valor, ENT_QUOTES, 'UTF-8');
}

function pesos($monto): string {
    return '$' . number_format((int) $monto, 0, ',', '.');
}
