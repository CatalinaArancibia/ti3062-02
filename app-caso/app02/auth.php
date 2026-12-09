<?php
// auth.php - sesión, login con contraseña + TOTP, roles y bitácora de actividad.
// Está fuera de la carpeta pública (/var/www/app02), igual que db.php.
require_once __DIR__ . '/db.php';

const MAX_FALLOS        = 5;     // intentos fallidos permitidos...
const VENTANA_FALLOS    = 15;    // ...en esta cantidad de minutos
const INACTIVIDAD_SEG   = 900;   // cierre de sesión tras 15 minutos sin actividad
const PREAUTH_SEG       = 300;   // tiempo para ingresar el código MFA

const ROLES = [
    'administrador' => 'Administrador',
    'operador'      => 'Operador de Rentas',
    'auditor'       => 'Auditor',
];

// ---------- Sesión ----------
function iniciar_sesion(): void {
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('APP02SESION');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => $https,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
}

function ip_cliente(): string {
    return substr($_SERVER['REMOTE_ADDR'] ?? '', 0, 45);
}

function registrar_evento(PDO $db, string $usuario, string $evento, string $detalle = '', ?int $paso = null): void {
    $st = $db->prepare('INSERT INTO eventos_app (usuario, evento, detalle, ip, paso_totp)
                        VALUES (:u, :e, :d, :ip, :p)');
    $st->execute([
        ':u'  => substr($usuario, 0, 30),
        ':e'  => $evento,
        ':d'  => substr($detalle, 0, 255),
        ':ip' => ip_cliente(),
        ':p'  => $paso,
    ]);
}

function csrf_valido(): bool {
    return hash_equals($_SESSION['csrf'] ?? '', $_POST['csrf'] ?? '');
}

// Exige sesión iniciada (y uno de los roles indicados). Devuelve el usuario.
function requerir_login(PDO $db, array $roles = []): array {
    iniciar_sesion();
    $u = $_SESSION['usuario'] ?? null;
    if (!$u) {
        header('Location: login.php');
        exit;
    }
    if (time() - ($_SESSION['ultima_actividad'] ?? 0) > INACTIVIDAD_SEG) {
        registrar_evento($db, $u['usuario'], 'sesion_expirada');
        cerrar_sesion();
        header('Location: login.php?expirada=1');
        exit;
    }
    $_SESSION['ultima_actividad'] = time();
    if ($roles && !in_array($u['rol'], $roles, true)) {
        registrar_evento($db, $u['usuario'], 'acceso_denegado', basename($_SERVER['SCRIPT_NAME']));
        http_response_code(403);
        pagina_inicio('Acceso denegado', $u, '');
        echo '<p class="mensaje error">Tu rol (' . e(ROLES[$u['rol']]) . ') no tiene permiso para esta sección. El intento quedó registrado.</p>';
        pagina_fin();
        exit;
    }
    return $u;
}

function cerrar_sesion(): void {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 3600, $p['path'], $p['domain'] ?? '', $p['secure'], $p['httponly']);
    }
    session_destroy();
}

// ---------- Bloqueo por intentos fallidos ----------
// La cuenta se bloquea en el intento fallido número MAX_FALLOS y queda bloqueada
// VENTANA_FALLOS minutos desde ese momento. Todo se calcula con los eventos
// registrados (la aplicación no necesita permiso para modificar datos).

// Último reinicio del contador: último inicio de sesión correcto o último bloqueo.
function sql_inicio_contador(): string {
    return "COALESCE((SELECT MAX(fecha) FROM eventos_app
                       WHERE usuario = :u0 AND evento IN ('login_ok', 'cuenta_bloqueada', 'cuenta_desbloqueada')), '1970-01-02')";
}

function fallos_recientes(PDO $db, string $usuario): int {
    $st = $db->prepare("SELECT COUNT(*) FROM eventos_app
                         WHERE usuario = :u
                           AND evento IN ('login_fallido', 'mfa_fallido')
                           AND fecha >= NOW() - INTERVAL " . VENTANA_FALLOS . " MINUTE
                           AND fecha > " . sql_inicio_contador());
    $st->execute([':u' => $usuario, ':u0' => $usuario]);
    return (int) $st->fetchColumn();
}

// Si la cuenta está bloqueada devuelve la hora de desbloqueo (HH:MM); si no, null.
function bloqueada_hasta(PDO $db, string $usuario): ?string {
    $st = $db->prepare("SELECT DATE_FORMAT(MAX(fecha) + INTERVAL " . VENTANA_FALLOS . " MINUTE, '%H:%i')
                          FROM eventos_app
                         WHERE usuario = :u AND evento = 'cuenta_bloqueada'
                           AND fecha > NOW() - INTERVAL " . VENTANA_FALLOS . " MINUTE
                           AND fecha > COALESCE((SELECT MAX(fecha) FROM eventos_app
                                                  WHERE usuario = :u0 AND evento IN ('login_ok', 'cuenta_desbloqueada')), '1970-01-02')");
    $st->execute([':u' => $usuario, ':u0' => $usuario]);
    $hasta = $st->fetchColumn();
    return $hasta ?: null;
}

// Registra un intento fallido y, si se alcanzó el máximo, bloquea la cuenta.
// Devuelve el mensaje que se muestra al usuario.
function procesar_fallo(PDO $db, string $usuario, string $evento, string $detalle, string $texto): string {
    registrar_evento($db, $usuario, $evento, $detalle);
    $fallos = fallos_recientes($db, $usuario);
    if ($fallos >= MAX_FALLOS) {
        registrar_evento($db, $usuario, 'cuenta_bloqueada', MAX_FALLOS . ' intentos fallidos');
        return mensaje_bloqueo(bloqueada_hasta($db, $usuario));
    }
    $quedan = MAX_FALLOS - $fallos;
    return $texto . ' Te ' . ($quedan === 1 ? 'queda 1 intento' : "quedan $quedan intentos") . ' antes del bloqueo.';
}

// Lista de cuentas con bloqueo vigente: [['usuario' => ..., 'hasta' => 'HH:MM'], ...]
function cuentas_bloqueadas(PDO $db): array {
    $st = $db->query("SELECT DISTINCT usuario FROM eventos_app
                       WHERE evento = 'cuenta_bloqueada'
                         AND fecha > NOW() - INTERVAL " . VENTANA_FALLOS . " MINUTE
                       ORDER BY usuario");
    $lista = [];
    foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $usuario) {
        if ($hasta = bloqueada_hasta($db, $usuario)) {
            $lista[] = ['usuario' => $usuario, 'hasta' => $hasta];
        }
    }
    return $lista;
}

function mensaje_bloqueo(?string $hasta): string {
    return 'Cuenta bloqueada por ' . MAX_FALLOS . ' intentos fallidos. Podrás intentarlo de nuevo a las '
         . ($hasta ?? 'pocos minutos') . ' (' . VENTANA_FALLOS . ' minutos de bloqueo).';
}

// ---------- TOTP (RFC 6238: HMAC-SHA1, 30 segundos, 6 dígitos) ----------
function base32_decodificar(string $b32): string {
    $alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $b32 = strtoupper(preg_replace('/[^A-Za-z2-7]/', '', $b32));
    $bits = '';
    foreach (str_split($b32) as $c) {
        $bits .= str_pad(decbin(strpos($alfabeto, $c)), 5, '0', STR_PAD_LEFT);
    }
    $bin = '';
    foreach (str_split($bits, 8) as $byte) {
        if (strlen($byte) === 8) {
            $bin .= chr(bindec($byte));
        }
    }
    return $bin;
}

function totp_codigo(string $secreto, int $paso): string {
    $mensaje = pack('N*', 0, $paso);
    $hash = hash_hmac('sha1', $mensaje, base32_decodificar($secreto), true);
    $offset = ord($hash[19]) & 0x0F;
    $num = ((ord($hash[$offset]) & 0x7F) << 24) | (ord($hash[$offset + 1]) << 16)
         | (ord($hash[$offset + 2]) << 8) | ord($hash[$offset + 3]);
    return str_pad((string) ($num % 1000000), 6, '0', STR_PAD_LEFT);
}

// Devuelve el paso de tiempo que coincide (tolera ±30 s de desfase) o null.
function totp_verificar(string $secreto, string $codigo): ?int {
    if (!preg_match('/^\d{6}$/', $codigo)) {
        return null;
    }
    $actual = intdiv(time(), 30);
    foreach ([0, -1, 1] as $d) {
        if (hash_equals(totp_codigo($secreto, $actual + $d), $codigo)) {
            return $actual + $d;
        }
    }
    return null;
}

// Un mismo código no se puede usar dos veces (evita reutilización).
function totp_ya_usado(PDO $db, string $usuario, int $paso): bool {
    $st = $db->prepare("SELECT COUNT(*) FROM eventos_app
                         WHERE usuario = :u AND evento = 'login_ok' AND paso_totp = :p");
    $st->execute([':u' => $usuario, ':p' => $paso]);
    return (int) $st->fetchColumn() > 0;
}

// ---------- Plantilla común ----------
function pagina_inicio(string $titulo, ?array $u, string $activo): void {
    $menu = [];
    if ($u) {
        $menu['index.php'] = 'Pagos registrados';
        $menu['index.php?filtro=pendientes'] = '2ª cuota pendiente';
        if (in_array($u['rol'], ['administrador', 'operador'], true)) {
            $menu['registrar.php'] = 'Registrar pago';
        }
        if (in_array($u['rol'], ['administrador', 'auditor'], true)) {
            $menu['actividad.php'] = 'Bitácora de actividad';
        }
    }
    ?>
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= e($titulo) ?> · Permisos de circulación</title>
  <link rel="stylesheet" href="estilo.css?v=3">
</head>
<body>
  <header>
    <div class="contenedor">
      <div class="cabecera-fila">
        <div>
          <h1>Registro de pagos de permisos de circulación</h1>
          <p>Municipalidad · Departamento de Rentas · Vehículos identificados por seudónimo (Ley 21.719)</p>
        </div>
        <?php if ($u): ?>
          <div class="sesion">
            <span><strong><?= e($u['nombre']) ?></strong> · <span class="rol rol-<?= e($u['rol']) ?>"><?= e(ROLES[$u['rol']]) ?></span></span>
            <form method="post" action="logout.php">
              <input type="hidden" name="csrf" value="<?= e($_SESSION['csrf']) ?>">
              <button type="submit" class="salir">Cerrar sesión</button>
            </form>
          </div>
        <?php endif; ?>
      </div>
      <?php if ($menu): ?>
        <nav>
          <?php foreach ($menu as $url => $texto): ?>
            <a href="<?= e($url) ?>" class="<?= $url === $activo ? 'activo' : '' ?>"><?= e($texto) ?></a>
          <?php endforeach; ?>
        </nav>
      <?php endif; ?>
    </div>
  </header>
  <main class="contenedor">
    <?php
}

function pagina_fin(): void {
    ?>
  </main>
  <footer>Servidor web-02 · TI3062 · Catalina Arancibia · N° 02</footer>
  <script src="app.js?v=3"></script>
</body>
</html>
    <?php
}
