<?php
require '/var/www/app02/auth.php';
cabeceras_seguridad();
iniciar_sesion();

if ($_SERVER['REQUEST_METHOD'] === 'POST' && csrf_valido() && !empty($_SESSION['usuario'])) {
    try {
        registrar_evento(conexion(), $_SESSION['usuario']['usuario'], 'logout');
    } catch (PDOException $ex) {
        error_log('app02: ' . $ex->getMessage());
    }
    cerrar_sesion();
}
header('Location: login.php');
exit;
