<?php
// crear_usuario_app.php - genera el alta de un usuario de la aplicación.
// Uso (en web-02):  sudo php /var/www/app02/herramientas/crear_usuario_app.php USUARIO ROL "Nombre completo"
// Roles: administrador | operador | auditor
// No escribe en la base de datos (el usuario app02 no tiene permiso para eso):
// muestra el secreto MFA y genera el SQL que el administrador ejecuta en bd-02.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

[$script, $usuario, $rol, $nombre] = array_pad($argv, 4, '');
$usuario = strtolower(trim($usuario));
if (!preg_match('/^[a-z0-9._-]{3,30}$/', $usuario) || !in_array($rol, ['administrador', 'operador', 'auditor'], true) || trim($nombre) === '') {
    fwrite(STDERR, "Uso: php crear_usuario_app.php USUARIO administrador|operador|auditor \"Nombre completo\"\n");
    exit(1);
}

function leer_oculto(string $texto): string {
    echo $texto;
    shell_exec('stty -echo');
    $valor = rtrim((string) fgets(STDIN), "\r\n");
    shell_exec('stty echo');
    echo "\n";
    return $valor;
}

$clave = leer_oculto("Contraseña para $usuario (mínimo 12 caracteres): ");
if (strlen($clave) < 12 || !preg_match('/[A-Za-z]/', $clave) || !preg_match('/\d/', $clave)) {
    fwrite(STDERR, "La contraseña debe tener al menos 12 caracteres, con letras y números.\n");
    exit(1);
}
if ($clave !== leer_oculto('Repite la contraseña: ')) {
    fwrite(STDERR, "Las contraseñas no coinciden.\n");
    exit(1);
}

// Secreto TOTP aleatorio de 160 bits en Base32 (RFC 4648)
$alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
$bits = '';
foreach (str_split(random_bytes(20)) as $b) {
    $bits .= str_pad(decbin(ord($b)), 8, '0', STR_PAD_LEFT);
}
$secreto = '';
foreach (str_split($bits, 5) as $grupo) {
    $secreto .= $alfabeto[bindec(str_pad($grupo, 5, '0'))];
}

$hash = password_hash($clave, PASSWORD_BCRYPT, ['cost' => 12]);
$emisor = 'Rentas TI3062-02';
$uri = 'otpauth://totp/' . rawurlencode("$emisor:$usuario") . '?secret=' . $secreto
     . '&issuer=' . rawurlencode($emisor) . '&algorithm=SHA1&digits=6&period=30';

echo "\n=== MFA para $usuario ===\n";
echo "En Google Authenticator: + > Introducir una clave de configuración\n";
echo "  Cuenta: $emisor ($usuario)\n";
echo "  Clave:  " . implode(' ', str_split($secreto, 4)) . "\n";
echo "  Tipo:   Basada en el tiempo\n\n";
if (trim((string) shell_exec('command -v qrencode'))) {
    echo "O escanea este código QR:\n";
    passthru('qrencode -t ANSIUTF8 ' . escapeshellarg($uri));
}

$sql = sprintf(
    "INSERT INTO ti3062_02.usuarios_app (usuario, nombre, rol, hash_clave, secreto_totp) VALUES ('%s', '%s', '%s', '%s', '%s');",
    $usuario, str_replace("'", "''", trim($nombre)), $rol, $hash, $secreto
);
$archivo = "/tmp/alta_$usuario.sql";
file_put_contents($archivo, $sql . "\n");
chmod($archivo, 0600);
echo "\nSQL generado en $archivo (permisos 600). Ejecútalo en bd-02 y luego bórralo.\n";
