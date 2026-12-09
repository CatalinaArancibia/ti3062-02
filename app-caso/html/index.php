<?php
require '/var/www/app02/auth.php';
cabeceras_seguridad();

$filtro = ($_GET['filtro'] ?? '') === 'pendientes' ? 'pendientes' : 'pagos';

// Columnas ordenables: clave URL => [título, expresión SQL, tipo].
// Solo se aceptan estas claves (lista blanca): el usuario nunca escribe SQL.
$columnas = $filtro === 'pendientes'
    ? [
        'vehiculo' => ['Vehículo',       'v.id_vehiculo',      'texto'],
        'tipo'     => ['Tipo',           'v.tipo',             'texto'],
        'marca'    => ['Marca',          'v.marca',            'texto'],
        'anio'     => ['Año',            'v.anio_fabricacion', 'numero'],
        'monto'    => ['Monto 1ª cuota', 'p1.monto',           'numero'],
        'fecha'    => ['Fecha 1ª cuota', 'p1.fecha_pago',      'fecha'],
      ]
    : [
        'id'       => ['N°',         'p.id_pago',          'numero'],
        'vehiculo' => ['Vehículo',   'p.id_vehiculo',      'texto'],
        'tipo'     => ['Tipo',       'v.tipo',             'texto'],
        'marca'    => ['Marca',      'v.marca',            'texto'],
        'anio'     => ['Año',        'v.anio_fabricacion', 'numero'],
        'cuota'    => ['Cuota',      'p.cuota',            'texto'],
        'monto'    => ['Monto',      'p.monto',            'numero'],
        'fecha'    => ['Fecha pago', 'p.fecha_pago',       'fecha'],
        'origen'   => ['Origen',     'p.registrado_por',   'texto'],
      ];

$orden_defecto = $filtro === 'pendientes' ? 'monto' : 'id';
$orden = array_key_exists($_GET['orden'] ?? '', $columnas) ? $_GET['orden'] : $orden_defecto;
$dir   = ($_GET['dir'] ?? '') === 'asc' ? 'asc' : (($_GET['dir'] ?? '') === 'desc' ? 'desc' : '');
if ($dir === '') {
    $dir = $columnas[$orden][2] === 'texto' ? 'asc' : 'desc';
}
$orden_sql = $columnas[$orden][1] . ' ' . strtoupper($dir);

// Encabezado de columna con enlace para ordenar.
function th_orden(string $clave, array $def, string $filtro, string $orden, string $dir): string {
    [$titulo, , $tipo] = $def;
    $activa = $clave === $orden;
    if ($activa) {
        $nueva = $dir === 'asc' ? 'desc' : 'asc';
        $flecha = $dir === 'asc' ? '▲' : '▼';
    } else {
        $nueva = $tipo === 'texto' ? 'asc' : 'desc';
        $flecha = '↕';
    }
    $ayuda = [
        'texto'  => ['asc' => 'A → Z', 'desc' => 'Z → A'],
        'numero' => ['asc' => 'menor a mayor', 'desc' => 'mayor a menor'],
        'fecha'  => ['asc' => 'más antigua primero', 'desc' => 'más reciente primero'],
    ][$tipo][$nueva];
    $params = ['orden' => $clave, 'dir' => $nueva];
    if ($filtro === 'pendientes') {
        $params = ['filtro' => 'pendientes'] + $params;
    }
    $url = 'index.php?' . http_build_query($params);
    return '<th class="' . ($activa ? 'orden-activo' : '') . '"><a href="' . e($url) . '" title="Ordenar: ' . e($ayuda) . '">'
         . e($titulo) . ' <span class="flecha">' . $flecha . '</span></a></th>';
}

try {
    $db = conexion();
    $u = requerir_login($db);   // los 3 roles pueden consultar
    $resumen = $db->query(
        "SELECT
           (SELECT COUNT(*) FROM vehiculos) AS vehiculos,
           (SELECT COUNT(*) FROM pagos_permiso) AS pagos,
           COUNT(*) AS pendientes,
           COALESCE(SUM(p1.monto), 0) AS monto_pendiente
         FROM pagos_permiso p1
         WHERE p1.cuota = '1a'
           AND NOT EXISTS (SELECT 1 FROM pagos_permiso p2
                           WHERE p2.id_vehiculo = p1.id_vehiculo AND p2.cuota = '2a')"
    )->fetch();

    if ($filtro === 'pendientes') {
        $filas = $db->query(
            "SELECT v.id_vehiculo, v.tipo, v.marca, v.anio_fabricacion, p1.monto, p1.fecha_pago
               FROM vehiculos v
               JOIN pagos_permiso p1 ON p1.id_vehiculo = v.id_vehiculo AND p1.cuota = '1a'
               LEFT JOIN pagos_permiso p2 ON p2.id_vehiculo = v.id_vehiculo AND p2.cuota = '2a'
              WHERE p2.id_pago IS NULL
              ORDER BY $orden_sql, v.id_vehiculo"
        )->fetchAll();
    } else {
        $filas = $db->query(
            "SELECT p.id_pago, p.id_vehiculo, v.tipo, v.marca, v.anio_fabricacion,
                    p.cuota, p.monto, p.fecha_pago, p.registrado_por
               FROM pagos_permiso p
               JOIN vehiculos v ON v.id_vehiculo = p.id_vehiculo
              ORDER BY $orden_sql, p.id_pago DESC"
        )->fetchAll();
    }
} catch (PDOException $ex) {
    error_log('app02: ' . $ex->getMessage());
    http_response_code(500);
    exit('No fue posible conectar con la base de datos.');
}

function boton_copiar(string $valor): string {
    return '<button type="button" class="copiar" data-copiar="' . e($valor) . '" title="Copiar ' . e($valor) . '" aria-label="Copiar ' . e($valor) . '">⧉</button>';
}
$puede_registrar = in_array($u['rol'], ['administrador', 'operador'], true);
pagina_inicio('Pagos', $u, $filtro === 'pendientes' ? 'index.php?filtro=pendientes' : 'index.php');
?>
    <section class="resumen">
      <div><strong><?= e($resumen['vehiculos']) ?></strong><span>vehículos</span></div>
      <div><strong><?= e($resumen['pagos']) ?></strong><span>pagos registrados</span></div>
      <div><strong><?= e($resumen['pendientes']) ?></strong><span>con 2ª cuota pendiente</span></div>
      <div><strong><?= pesos($resumen['monto_pendiente']) ?></strong><span>monto pendiente estimado</span></div>
    </section>

    <div class="barra-tabla">
      <h2><?= $filtro === 'pendientes' ? 'Vehículos con 2ª cuota pendiente' : 'Pagos registrados' ?></h2>
      <div class="buscador">
        <input type="search" id="filtro-tabla" placeholder="Buscar en la tabla (seudónimo, marca, tipo…)" autocomplete="off">
        <small id="contador-filas"><?= count($filas) ?> filas</small>
      </div>
    </div>

    <table id="tabla-datos">
      <thead>
        <tr>
          <?php foreach ($columnas as $clave => $def): ?>
            <?= th_orden($clave, $def, $filtro, $orden, $dir) ?>
          <?php endforeach; ?>
          <?php if ($filtro === 'pendientes' && $puede_registrar): ?><th>Acción</th><?php endif; ?>
        </tr>
      </thead>
      <tbody>
      <?php if ($filtro === 'pendientes'): ?>
        <?php foreach ($filas as $f): ?>
          <tr>
            <td class="celda-vehiculo"><span><?= e($f['id_vehiculo']) ?></span><?= boton_copiar($f['id_vehiculo']) ?></td>
            <td><?= e($f['tipo']) ?></td>
            <td><?= e($f['marca']) ?></td>
            <td><?= e($f['anio_fabricacion']) ?></td>
            <td class="num"><?= pesos($f['monto']) ?></td>
            <td><?= e($f['fecha_pago']) ?></td>
            <?php if ($puede_registrar): ?>
            <td>
              <a class="boton-accion" href="registrar.php?<?= e(http_build_query(['vehiculo' => $f['id_vehiculo'], 'cuota' => '2a', 'monto' => $f['monto']])) ?>">Registrar 2ª cuota</a>
            </td>
            <?php endif; ?>
          </tr>
        <?php endforeach; ?>
      <?php else: ?>
        <?php foreach ($filas as $f): ?>
          <tr>
            <td><?= e($f['id_pago']) ?></td>
            <td class="celda-vehiculo"><span><?= e($f['id_vehiculo']) ?></span><?= boton_copiar($f['id_vehiculo']) ?></td>
            <td><?= e($f['tipo']) ?></td>
            <td><?= e($f['marca']) ?></td>
            <td><?= e($f['anio_fabricacion']) ?></td>
            <td><?= e($f['cuota']) ?></td>
            <td class="num"><?= pesos($f['monto']) ?></td>
            <td><?= e($f['fecha_pago']) ?></td>
            <td><span class="etiqueta <?= $f['registrado_por'] !== 'carga_inicial' ? 'web' : '' ?>"><?= e($f['registrado_por']) ?></span></td>
          </tr>
        <?php endforeach; ?>
      <?php endif; ?>
      </tbody>
    </table>
<?php pagina_fin(); ?>
