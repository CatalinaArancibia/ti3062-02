CREATE DATABASE IF NOT EXISTS ti3062_02 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ti3062_02;

CREATE TABLE vehiculos (
  id_vehiculo      CHAR(7)      NOT NULL,
  tipo             VARCHAR(30)  NOT NULL,
  marca            VARCHAR(40)  NOT NULL,
  anio_fabricacion SMALLINT     NOT NULL,
  combustible      VARCHAR(20)  NOT NULL,
  PRIMARY KEY (id_vehiculo)
) ENGINE=InnoDB;

CREATE TABLE pagos_permiso (
  id_pago        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_vehiculo    CHAR(7)      NOT NULL,
  cuota          ENUM('1a','2a') NOT NULL,
  monto          INT UNSIGNED NOT NULL,
  fecha_pago     DATE         NOT NULL,
  registrado_por VARCHAR(30)  NOT NULL DEFAULT 'formulario_web',
  creado_en      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_pago),
  UNIQUE KEY uq_vehiculo_cuota (id_vehiculo, cuota),
  CONSTRAINT fk_pago_vehiculo FOREIGN KEY (id_vehiculo)
    REFERENCES vehiculos (id_vehiculo) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;
