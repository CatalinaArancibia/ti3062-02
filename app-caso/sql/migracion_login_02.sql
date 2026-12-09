-- migracion_login_02.sql - usuarios de la aplicación, bitácora de actividad y permisos por tabla
USE ti3062_02;

CREATE TABLE IF NOT EXISTS usuarios_app (
  id_usuario    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario       VARCHAR(30)  NOT NULL,
  nombre        VARCHAR(80)  NOT NULL,
  rol           ENUM('administrador','operador','auditor') NOT NULL,
  hash_clave    VARCHAR(255) NOT NULL,
  secreto_totp  VARCHAR(64)  NOT NULL,
  activo        TINYINT(1)   NOT NULL DEFAULT 1,
  creado_en     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_usuario),
  UNIQUE KEY uq_usuario (usuario)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS eventos_app (
  id_evento   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  fecha       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  usuario     VARCHAR(30)  NOT NULL,
  evento      VARCHAR(30)  NOT NULL,
  detalle     VARCHAR(255) NOT NULL DEFAULT '',
  ip          VARCHAR(45)  NOT NULL DEFAULT '',
  paso_totp   BIGINT       NULL,
  PRIMARY KEY (id_evento),
  KEY ix_usuario_fecha (usuario, fecha),
  KEY ix_evento (evento)
) ENGINE=InnoDB;

-- Permisos por tabla: la aplicación lee todo, pero solo puede INSERTAR pagos y eventos.
-- No puede crear usuarios, ni modificar o borrar nada.
REVOKE SELECT, INSERT ON ti3062_02.* FROM 'app02'@'10.2.1.110';
GRANT SELECT ON ti3062_02.* TO 'app02'@'10.2.1.110';
GRANT INSERT ON ti3062_02.pagos_permiso TO 'app02'@'10.2.1.110';
GRANT INSERT ON ti3062_02.eventos_app   TO 'app02'@'10.2.1.110';
FLUSH PRIVILEGES;
