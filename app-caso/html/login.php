<?php
require '/var/www/app02/auth.php';
cabeceras_seguridad();
iniciar_sesion();

if (!empty($_SESSION['usuario'])) {
    header('Location: index.php');
    exit;
}

// Hash de relleno: se verifica igual cuando el usuario no existe, para que la
// respuesta tarde lo mismo y no revele qué usuarios existen.
const HASH_RELLENO = '$2y$12$7I4JO2FSoWght/rhzNKcaei2TEaPzYDJntkPAD7jp.Z3hI0Vc44De';

$paso = isset($_SESSION['preauth']) && time() - $_SESSION['preauth']['t'] < PREAUTH_SEG ? 'mfa' : 'clave';
if ($paso === 'clave') {
    unset($_SESSION['preauth']);
}
$mensaje = isset($_GET['expirada']) ? 'Tu sesión se cerró por inactividad.' : '';
$tipo = 'aviso';

try {
    $db = conexion();

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        if (!csrf_valido()) {
            $mensaje = 'El formulario expiró. Vuelve a intentarlo.';
            $tipo = 'error';
        } elseif (($_POST['accion'] ?? '') === 'cancelar') {
            unset($_SESSION['preauth']);
            $paso = 'clave';
            $mensaje = '';
        } elseif ($paso === 'clave') {
            // Paso 1: usuario + contraseña
            $usuario = strtolower(trim($_POST['usuario'] ?? ''));
            $clave = $_POST['clave'] ?? '';
            $valido = preg_match('/^[a-z0-9._-]{3,30}$/', $usuario) === 1;

            $hasta = $valido ? bloqueada_hasta($db, $usuario) : null;
            if ($hasta) {
                registrar_evento($db, $usuario, 'login_bloqueado', 'intento con la cuenta bloqueada');
                $mensaje = mensaje_bloqueo($hasta);
                $tipo = 'error';
            } else {
                $fila = false;
                if ($valido) {
                    $st = $db->prepare('SELECT id_usuario, usuario, nombre, rol, hash_clave, activo
                                          FROM usuarios_app WHERE usuario = :u');
                    $st->execute([':u' => $usuario]);
                    $fila = $st->fetch();
                }
                $ok = password_verify($clave, $fila['hash_clave'] ?? HASH_RELLENO);
                if ($fila && $fila['activo'] && $ok) {
                    $_SESSION['preauth'] = ['id' => (int) $fila['id_usuario'], 't' => time()];
                    $paso = 'mfa';
                    $mensaje = '';
                } else {
                    $mensaje = $valido
                        ? procesar_fallo($db, $usuario, 'login_fallido', $fila ? 'contraseña incorrecta' : 'usuario inexistente', 'Usuario o contraseña incorrectos.')
                        : 'Usuario o contraseña incorrectos.';
                    $tipo = 'error';
                }
            }
        } else {
            // Paso 2: código MFA
            $st = $db->prepare('SELECT id_usuario, usuario, nombre, rol, secreto_totp, activo
                                  FROM usuarios_app WHERE id_usuario = :id');
            $st->execute([':id' => $_SESSION['preauth']['id']]);
            $fila = $st->fetch();
            $codigo = preg_replace('/\s+/', '', $_POST['codigo'] ?? '');

            if (!$fila || !$fila['activo']) {
                unset($_SESSION['preauth']);
                $paso = 'clave';
                $mensaje = 'Usuario no disponible.';
                $tipo = 'error';
            } elseif ($hasta = bloqueada_hasta($db, $fila['usuario'])) {
                registrar_evento($db, $fila['usuario'], 'login_bloqueado', 'intento con la cuenta bloqueada');
                unset($_SESSION['preauth']);
                $paso = 'clave';
                $mensaje = mensaje_bloqueo($hasta);
                $tipo = 'error';
            } else {
                $paso_totp = totp_verificar($fila['secreto_totp'], $codigo);
                if ($paso_totp !== null && !totp_ya_usado($db, $fila['usuario'], $paso_totp)) {
                    session_regenerate_id(true);
                    unset($_SESSION['preauth']);
                    $_SESSION['usuario'] = [
                        'id'      => (int) $fila['id_usuario'],
                        'usuario' => $fila['usuario'],
                        'nombre'  => $fila['nombre'],
                        'rol'     => $fila['rol'],
                    ];
                    $_SESSION['ultima_actividad'] = time();
                    $_SESSION['csrf'] = bin2hex(random_bytes(32));
                    registrar_evento($db, $fila['usuario'], 'login_ok', ROLES[$fila['rol']], $paso_totp);
                    header('Location: index.php');
                    exit;
                }
                $mensaje = procesar_fallo($db, $fila['usuario'], 'mfa_fallido',
                    $paso_totp !== null ? 'código reutilizado' : 'código incorrecto',
                    $paso_totp !== null ? 'Ese código ya fue usado. Espera el siguiente.' : 'Código incorrecto.');
                $tipo = 'error';
                if (bloqueada_hasta($db, $fila['usuario'])) {
                    unset($_SESSION['preauth']);
                    $paso = 'clave';
                }
            }
        }
    }
} catch (PDOException $ex) {
    error_log('app02: ' . $ex->getMessage());
    http_response_code(500);
    exit('No fue posible conectar con la base de datos.');
}

pagina_inicio('Iniciar sesión', null, '');
?>
<section class="login">
  <h2><?= $paso === 'mfa' ? 'Verificación en dos pasos' : 'Iniciar sesión' ?></h2>
  <?php if ($mensaje): ?>
    <p class="mensaje <?= e($tipo) ?>"><?= e($mensaje) ?></p>
  <?php endif; ?>

  <form method="post" action="login.php" class="formulario" autocomplete="off">
    <input type="hidden" name="csrf" value="<?= e($_SESSION['csrf']) ?>">
    <?php if ($paso === 'clave'): ?>
      <label for="usuario">Usuario</label>
      <input type="text" id="usuario" name="usuario" required maxlength="30" autofocus autocapitalize="none">
      <label for="clave">Contraseña</label>
      <input type="password" id="clave" name="clave" required autocomplete="current-password">
      <button type="submit">Continuar</button>
    <?php else: ?>
      <p class="ayuda-login">Abre Google Authenticator e ingresa el código de 6 dígitos de <strong>Rentas TI3062-02</strong>.</p>
      <label for="codigo">Código de verificación</label>
      <input type="text" id="codigo" name="codigo" required inputmode="numeric" pattern="\d{6}" maxlength="6" autofocus autocomplete="one-time-code" class="codigo-mfa">
      <button type="submit">Verificar</button>
      <button type="submit" name="accion" value="cancelar" class="secundario" formnovalidate>Cancelar</button>
    <?php endif; ?>
  </form>
  <p class="nota-seguridad">Acceso solo para personal autorizado. Tras <?= MAX_FALLOS ?> intentos fallidos la cuenta se bloquea <?= VENTANA_FALLOS ?> minutos. Todos los accesos quedan registrados.</p>
</section>
<?php pagina_fin(); ?>
