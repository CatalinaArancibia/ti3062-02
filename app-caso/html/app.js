// app.js - comportamiento de la interfaz (archivo externo: lo exige la política CSP 'self').
(function () {
  'use strict';

  // Quita tildes y pasa a minúsculas para comparar textos.
  function normalizar(texto) {
    return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  // Copia texto al portapapeles. En HTTP (sin HTTPS) navigator.clipboard no
  // está disponible, por eso se usa un respaldo con un textarea temporal.
  function copiarTexto(texto) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(texto);
    }
    return new Promise(function (resolver, rechazar) {
      var area = document.createElement('textarea');
      area.value = texto;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy') ? resolver() : rechazar();
      } catch (e) {
        rechazar(e);
      }
      document.body.removeChild(area);
    });
  }

  function marcar(boton, simbolo, clase) {
    var original = boton.textContent;
    boton.textContent = simbolo;
    boton.classList.add(clase);
    setTimeout(function () {
      boton.textContent = original;
      boton.classList.remove(clase);
    }, 1200);
  }

  // 1) Botones "copiar seudónimo"
  document.querySelectorAll('[data-copiar]').forEach(function (boton) {
    boton.addEventListener('click', function () {
      copiarTexto(boton.dataset.copiar).then(
        function () { marcar(boton, '✓', 'copiado'); },
        function () { marcar(boton, '✗', 'error'); }
      );
    });
  });

  // 2) Buscador de la tabla (filtra filas mientras se escribe)
  var filtroTabla = document.getElementById('filtro-tabla');
  if (filtroTabla) {
    var filas = document.querySelectorAll('#tabla-datos tbody tr');
    var contador = document.getElementById('contador-filas');
    filtroTabla.addEventListener('input', function () {
      var q = normalizar(filtroTabla.value.trim());
      var visibles = 0;
      filas.forEach(function (tr) {
        var ver = !q || normalizar(tr.textContent).indexOf(q) !== -1;
        tr.hidden = !ver;
        if (ver) { visibles++; }
      });
      contador.textContent = q ? visibles + ' de ' + filas.length + ' filas' : filas.length + ' filas';
    });
  }

  // 3) Formulario: buscador de vehículos y monto sugerido
  var buscar = document.getElementById('buscar-vehiculo');
  var select = document.getElementById('id_vehiculo');
  var cuota = document.getElementById('cuota');
  var monto = document.getElementById('monto');
  var aviso = document.getElementById('aviso-vehiculo');
  var montoAutomatico = false;

  function actualizarVehiculo() {
    var opcion = select.selectedOptions[0];
    aviso.textContent = '';
    aviso.className = 'ayuda';
    if (!opcion || !opcion.value) {
      if (montoAutomatico) { monto.value = ''; montoAutomatico = false; }
      return;
    }

    if (cuota.value === '2a' && opcion.dataset.tiene2 === '1') {
      aviso.textContent = 'Este vehículo ya tiene registrada la 2ª cuota.';
      aviso.className = 'ayuda alerta';
    }
    // Sugiere el monto de la 1ª cuota si el campo está vacío o fue sugerido antes.
    if (opcion.dataset.monto1 && (monto.value === '' || montoAutomatico)) {
      monto.value = opcion.dataset.monto1;
      montoAutomatico = true;
      if (!aviso.textContent) {
        aviso.textContent = 'Monto sugerido: igual a la 1ª cuota. Puedes modificarlo.';
      }
    }
  }

  if (buscar && select) {
    var opciones = Array.prototype.slice.call(select.options, 1);
    var info = document.getElementById('coincidencias');

    buscar.addEventListener('input', function () {
      var q = normalizar(buscar.value.trim());
      var visibles = opciones.filter(function (op) {
        var ver = !q || normalizar(op.textContent).indexOf(q) !== -1;
        op.hidden = !ver;
        op.disabled = !ver;
        return ver;
      });
      info.textContent = q ? visibles.length + ' coincidencia(s)' : '';
      if (visibles.length === 1) {
        select.value = visibles[0].value;
        actualizarVehiculo();
      } else if (select.selectedOptions[0] && select.selectedOptions[0].disabled) {
        select.value = '';
        actualizarVehiculo();
      }
    });

    select.addEventListener('change', actualizarVehiculo);
    cuota.addEventListener('change', actualizarVehiculo);
    monto.addEventListener('input', function () { montoAutomatico = false; });
    actualizarVehiculo();
  }
})();
