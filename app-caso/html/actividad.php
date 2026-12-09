<?php
require '/var/www/app02/auth.php';
cabeceras_seguridad();

// Etiquetas legibles para cada tipo de evento.
const EVENTOS = [
    'login_ok'        => ['Inicio de sesión',         'ok'],
    'login_fallido'   => ['Contraseña incorrecta',    'mal'],
    'mfa_fallido'     => ['Código MFA incorrecto',    'mal'],
    'cuenta_bloqueada' => ['Cuenta bloqueada',        'mal'],
    'login_bloqueado' => ['Intento con cuenta bloqueada', 'mal'],
    'acceso_denegado' => ['Acceso denegado',          'medio'],
    'pago_registrado' => ['Pago registrado',          'info'],
    'cuenta_desbloqueada' => ['Cuenta desbloqueada',   'ok'],
    'logout'          => ['Cierre de sesión',         ''],
    'sesion_expirada' => ['Sesión expirada',          ''],
];

try {
    $db = conexion();
    $u = requerir_login($db, ['administrador', 'auditor']);   // el operador no ve la bitácora

    // Desbloqueo de cuentas: solo el administrador. No modifica registros: agrega
    // un evento 'cuenta_desbloqueada' que anula el bloqueo y reinicia el contador.
    $aviso = '';
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['accion'] ?? '') === 'desbloquear') {
        $objetivo = strtolower(trim($_POST['usuario'] ?? ''));
        if ($u['rol'] !== 'administrador') {
            registrar_evento($db, $u['usuario'], 'acceso_denegado', 'desbloquear ' . $objetivo);
            http_response_code(403);
            exit('Acceso denegado.');
        }
        if (csrf_valido() && preg_match('/^[a-z0-9._-]{3,30}$/', $objetivo) && bloqueada_hasta($db, $objetivo)) {
            registrar_evento($db, $objetivo, 'cuenta_desbloqueada', 'Desbloqueada por ' . $u['usuario']);
            header('Location: actividad.php?desbloqueada=' . rawurlencode($objetivo));
            exit;
        }
        $aviso = 'No se pudo desbloquear la cuenta (ya no estaba bloqueada o el formulario expiró).';
    }
    if (isset($_GET['desbloqueada']) && preg_match('/^[a-z0-9._-]{3,30}$/', $_GET['desbloqueada'])) {
        $aviso = 'La cuenta ' . $_GET['desbloqueada'] . ' fue desbloqueada.';
    }
    $bloqueadas = cuentas_bloqueadas($db);

    $tipo = array_key_exists($_GET['evento'] ?? '', EVENTOS) ? $_GET['evento'] : '';
    $resumen = $db->query(
        "SELECT evento, COUNT(*) AS total FROM eventos_app
          WHERE fecha >= NOW() - INTERVAL 1 DAY GROUP BY evento"
    )->fetchAll(PDO::FETCH_KEY_PAIR);

    if ($tipo) {
        $st = $db->prepare('SELECT fecha, usuario, evento, detalle, ip FROM eventos_app
                             WHERE evento = :e ORDER BY id_evento DESC LIMIT 300');
        $st->execute([':e' => $tipo]);
    } else {
        $st = $db->query('SELECT fecha, usuario, evento, detalle, ip FROM eventos_app
                           ORDER BY id_evento DESC LIMIT 300');
    }
    $eventos = $st->fetchAll();
} catch (PDOException $ex) {
    error_log('app02: ' . $ex->getMessage());
    http_response_code(500);
    exit('No fue posible conectar con la base de datos.');
}

pagina_inicio('Bitácora de actividad', $u, 'actividad.php');
?>
<section class="resumen">
  <div><strong><?= (int) ($resumen['login_ok'] ?? 0) ?></strong><span>inicios de sesión (24 h)</span></div>
  <div><strong><?= (int) (($resumen['login_fallido'] ?? 0) + ($resumen['mfa_fallido'] ?? 0)) ?></strong><span>intentos fallidos (24 h)</span></div>
  <div><strong><?= (int) (($resumen['cuenta_bloqueada'] ?? 0) + ($resumen['acceso_denegado'] ?? 0)) ?></strong><span>bloqueos y accesos denegados (24 h)</span></div>
  <div><strong><?= (int) ($resumen['pago_registrado'] ?? 0) ?></strong><span>pagos registrados (24 h)</span></div>
</section>

<?php if ($aviso): ?>
  <p class="mensaje <?= str_starts_with($aviso, 'La cuenta') ? 'ok' : 'error' ?>"><?= e($aviso) ?></p>
<?php endif; ?>

<h2>Cuentas bloqueadas</h2>
<?php if (!$bloqueadas): ?>
  <p class="pendiente">No hay cuentas bloqueadas en este momento.</p>
<?php else: ?>
  <table class="tabla-bloqueadas">
    <thead><tr><th>Usuario</th><th>Bloqueada hasta</th><?php if ($u['rol'] === 'administrador'): ?><th>Acción</th><?php endif; ?></tr></thead>
    <tbody>
    <?php foreach ($bloqueadas as $b): ?>
      <tr>
        <td class="celda-vehiculo"><?= e($b['usuario']) ?></td>
        <td><?= e($b['hasta']) ?></td>
        <?php if ($u['rol'] === 'administrador'): ?>
        <td>
          <form method="post" action="actividad.php" class="form-inline">
            <input type="hidden" name="csrf" value="<?= e($_SESSION['csrf']) ?>">
            <input type="hidden" name="accion" value="desbloquear">
            <input type="hidden" name="usuario" value="<?= e($b['usuario']) ?>">
            <button type="submit" class="boton-accion">Desbloquear</button>
          </form>
        </td>
        <?php endif; ?>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table>
<?php endif; ?>

<div class="barra-tabla">
  <h2>Bitácora de actividad</h2>
  <div class="buscador">
    <input type="search" id="filtro-tabla" placeholder="Buscar (usuario, evento, IP…)" autocomplete="off">
    <small id="contador-filas"><?= count($eventos) ?> filas</small>
  </div>
</div>

<p class="filtros-evento">
  <a href="actividad.php" class="<?= $tipo === '' ? 'activo' : '' ?>">Todos</a>
  <?php foreach (EVENTOS as $clave => [$texto]): ?>
    <a href="actividad.php?evento=<?= e($clave) ?>" class="<?= $tipo === $clave ? 'activo' : '' ?>"><?= e($texto) ?></a>
  <?php endforeach; ?>
</p>

<table id="tabla-datos">
  <thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Evento</th><th>Detalle</th><th>IP</th></tr></thead>
  <tbody>
  <?php foreach ($eventos as $ev): [$texto, $clase] = EVENTOS[$ev['evento']] ?? [$ev['evento'], '']; ?>
    <tr>
      <td><?= e($ev['fecha']) ?></td>
      <td class="celda-vehiculo"><?= e($ev['usuario']) ?></td>
      <td><span class="etiqueta ev-<?= e($clase) ?>"><?= e($texto) ?></span></td>
      <td><?= e($ev['detalle']) ?></td>
      <td><?= e($ev['ip']) ?></td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>
<p class="nota-seguridad">La bitácora es de solo lectura: la aplicación únicamente puede agregar eventos (permiso INSERT), nunca modificarlos ni borrarlos.</p>
<?php pagina_fin(); ?>
