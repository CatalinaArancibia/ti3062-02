<?php
require '/var/www/app02/auth.php';
cabeceras_seguridad();

$mensaje = '';
$tipo_mensaje = '';
$datos = ['id_vehiculo' => '', 'cuota' => '2a', 'monto' => '', 'fecha_pago' => date('Y-m-d')];

// Datos precargados desde "Registrar 2ª cuota" (se validan antes de usarlos).
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (preg_match('/^V\d{6}$/', $_GET['vehiculo'] ?? '')) {
        $datos['id_vehiculo'] = $_GET['vehiculo'];
    }
    if (in_array($_GET['cuota'] ?? '', ['1a', '2a'], true)) {
        $datos['cuota'] = $_GET['cuota'];
    }
    if (ctype_digit($_GET['monto'] ?? '') && (int) $_GET['monto'] <= 10000000) {
        $datos['monto'] = $_GET['monto'];
    }
}

try {
    $db = conexion();
    $u = requerir_login($db, ['administrador', 'operador']);   // el auditor no registra

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $datos = [
            'id_vehiculo' => trim($_POST['id_vehiculo'] ?? ''),
            'cuota'       => $_POST['cuota'] ?? '',
            'monto'       => trim($_POST['monto'] ?? ''),
            'fecha_pago'  => $_POST['fecha_pago'] ?? '',
        ];
        $errores = [];

        if (!csrf_valido()) {
            $errores[] = 'La sesión del formulario no es válida. Recarga la página.';
        }
        if (!preg_match('/^V\d{6}$/', $datos['id_vehiculo'])) {
            $errores[] = 'Selecciona un vehículo válido.';
        }
        if (!in_array($datos['cuota'], ['1a', '2a'], true)) {
            $errores[] = 'La cuota debe ser 1ª o 2ª.';
        }
        if (!ctype_digit($datos['monto']) || (int) $datos['monto'] < 1 || (int) $datos['monto'] > 10000000) {
            $errores[] = 'El monto debe ser un número entero entre 1 y 10.000.000.';
        }
        $fecha = DateTime::createFromFormat('Y-m-d', $datos['fecha_pago']);
        if (!$fecha || $fecha->format('Y-m-d') !== $datos['fecha_pago']
            || $datos['fecha_pago'] < '2025-01-01' || $datos['fecha_pago'] > date('Y-m-d')) {
            $errores[] = 'La fecha debe estar entre 2025-01-01 y hoy.';
        }

        if ($errores) {
            $mensaje = implode(' ', $errores);
            $tipo_mensaje = 'error';
        } else {
            $sql = 'INSERT INTO pagos_permiso (id_vehiculo, cuota, monto, fecha_pago, registrado_por)
                    VALUES (:id, :cuota, :monto, :fecha, :origen)';
            $stmt = $db->prepare($sql);
            try {
                $stmt->execute([
                    ':id'     => $datos['id_vehiculo'],
                    ':cuota'  => $datos['cuota'],
                    ':monto'  => (int) $datos['monto'],
                    ':fecha'  => $datos['fecha_pago'],
                    ':origen' => $u['usuario'],
                ]);
                $id_pago = $db->lastInsertId();
                registrar_evento($db, $u['usuario'], 'pago_registrado',
                    "Pago N° $id_pago · {$datos['id_vehiculo']} · cuota {$datos['cuota']} · $" . number_format((int) $datos['monto'], 0, ',', '.'));
                $mensaje = 'Pago N° ' . $id_pago . ' registrado correctamente.';
                $tipo_mensaje = 'ok';
                $datos = ['id_vehiculo' => '', 'cuota' => '2a', 'monto' => '', 'fecha_pago' => date('Y-m-d')];
            } catch (PDOException $ex) {
                if ($ex->errorInfo[1] === 1062) {
                    $mensaje = 'Ese vehículo ya tiene registrada esa cuota.';
                } elseif ($ex->errorInfo[1] === 1452) {
                    $mensaje = 'El vehículo no existe.';
                } else {
                    error_log('app02: ' . $ex->getMessage());
                    $mensaje = 'No fue posible registrar el pago.';
                }
                $tipo_mensaje = 'error';
            }
        }
    }

    $vehiculos = $db->query(
        "SELECT v.id_vehiculo, v.tipo, v.marca, v.anio_fabricacion,
                p1.monto AS monto1, (p2.id_pago IS NOT NULL) AS tiene2
           FROM vehiculos v
           LEFT JOIN pagos_permiso p1 ON p1.id_vehiculo = v.id_vehiculo AND p1.cuota = '1a'
           LEFT JOIN pagos_permiso p2 ON p2.id_vehiculo = v.id_vehiculo AND p2.cuota = '2a'
          ORDER BY v.id_vehiculo"
    )->fetchAll();
} catch (PDOException $ex) {
    error_log('app02: ' . $ex->getMessage());
    http_response_code(500);
    exit('No fue posible conectar con la base de datos.');
}
pagina_inicio('Registrar pago', $u, 'registrar.php');
?>
    <h2>Registrar pago</h2>
    <?php if ($mensaje): ?>
      <p class="mensaje <?= e($tipo_mensaje) ?>"><?= e($mensaje) ?></p>
    <?php endif; ?>

    <form method="post" action="registrar.php" class="formulario">
      <input type="hidden" name="csrf" value="<?= e($_SESSION['csrf']) ?>">

      <label for="buscar-vehiculo">Buscar vehículo</label>
      <input type="search" id="buscar-vehiculo" placeholder="Pega el seudónimo (V000444) o escribe tipo o marca" autocomplete="off">
      <small id="coincidencias" class="ayuda"></small>

      <label for="id_vehiculo">Vehículo (seudónimo)</label>
      <select id="id_vehiculo" name="id_vehiculo" required>
        <option value="">Selecciona…</option>
        <?php foreach ($vehiculos as $v): ?>
          <option value="<?= e($v['id_vehiculo']) ?>"
                  data-monto1="<?= e($v['monto1'] ?? '') ?>"
                  data-tiene2="<?= $v['tiene2'] ? '1' : '0' ?>"
                  <?= $v['id_vehiculo'] === $datos['id_vehiculo'] ? 'selected' : '' ?>>
            <?= e($v['id_vehiculo'] . ' · ' . $v['tipo'] . ' · ' . $v['marca'] . ' ' . $v['anio_fabricacion'] . ($v['tiene2'] ? ' · 2ª cuota pagada' : '')) ?>
          </option>
        <?php endforeach; ?>
      </select>
      <small id="aviso-vehiculo" class="ayuda"></small>

      <label for="cuota">Cuota</label>
      <select id="cuota" name="cuota" required>
        <option value="1a" <?= $datos['cuota'] === '1a' ? 'selected' : '' ?>>1ª cuota</option>
        <option value="2a" <?= $datos['cuota'] === '2a' ? 'selected' : '' ?>>2ª cuota</option>
      </select>

      <label for="monto">Monto (CLP)</label>
      <input type="number" id="monto" name="monto" min="1" max="10000000" step="1" required value="<?= e($datos['monto']) ?>">

      <label for="fecha_pago">Fecha de pago</label>
      <input type="date" id="fecha_pago" name="fecha_pago" min="2025-01-01" max="<?= date('Y-m-d') ?>" required value="<?= e($datos['fecha_pago']) ?>">

      <button type="submit">Registrar pago</button>
    </form>
<?php pagina_fin(); ?>
