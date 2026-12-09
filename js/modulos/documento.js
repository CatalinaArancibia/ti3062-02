// documento.js — Genera el documento técnico (secciones 0 a 7) exclusivamente desde Store.data.
// El documento se arma como HTML y se imprime a PDF con el diálogo del navegador ("Guardar como PDF").

const opcionesPDF = { capturas: true };

const Doc = {
    e: (v) => UI.esc(v),
    lista: (v) => (Array.isArray(v) ? v.join(", ") : v || ""),

    tabla(cols, filas) {
        return `<table><thead><tr>${cols.map(([, l]) => `<th>${Doc.e(l)}</th>`).join("")}</tr></thead>
            <tbody>${filas.map((f) => `<tr>${cols.map(([k]) => `<td>${typeof k === "function" ? k(f) : Doc.e(Doc.lista(f[k]))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    },

    // Figura de evidencia: título, descripción, referencia a tarea/control y captura.
    figura(ruta, titulo, ref) {
        return `<figure><img src="${Doc.e(new URL(ruta, location.href).href)}" alt="${Doc.e(titulo)}">
            <figcaption>${Doc.e(titulo)}${ref ? ` · ${Doc.e(ref)}` : ""}</figcaption></figure>`;
    },

    generarHTML() {
        const d = Store.data;
        const m = d.meta;
        const r = Calc.resumen();
        const ahora = new Date();
        const fecha = ahora.toLocaleString("es-CL", { dateStyle: "long", timeStyle: "short" });
        const tareaNombre = (id) => (d.tareas.find((t) => t.id === id) || {}).nombre || "";
        const p = d.problematica;
        const im = d.implementacion || {};
        const evid = UI.mapaEvidencias();
        const refsTxt = (cods) => (Array.isArray(cods) ? cods : String(cods || "").split(/[,\s]+/)).filter(Boolean).join(", ");

        const s0 = `<section class="portada">
            <hr class="linea">
            <h1>Documento técnico del proyecto</h1>
            <p class="subtitulo">${Doc.e(m.evaluacion || "")}</p>
            <p class="subtitulo2">${Doc.e(m.proyecto || "")}</p>
            <hr class="linea">
            <table class="datos">
                <tr><th>NOMBRE:</th><td>${Doc.e(m.estudiante)}</td></tr>
                <tr><th>N° DE LISTA:</th><td>${Doc.e(m.numeroLista)}</td></tr>
                <tr><th>CARRERA:</th><td>${Doc.e(m.carrera || "")}</td></tr>
                <tr><th>ASIGNATURA:</th><td>${Doc.e(m.asignatura)}</td></tr>
                <tr><th>PROFESOR:</th><td>${Doc.e(m.docente)}</td></tr>
                <tr><th>FECHA:</th><td>${Doc.e(fecha)} (fecha de generación)</td></tr>
                <tr><th>URL DEL SISTEMA:</th><td>${Doc.e(m.urlSistema)}</td></tr>
                <tr><th>URL DEL REPOSITORIO:</th><td>${Doc.e(m.urlRepositorio)}</td></tr>
                <tr><th>APLICACIÓN DEL CASO:</th><td>${Doc.e(m.urlApp || "")}</td></tr>
            </table>
            <p class="nota">Documento generado automáticamente por el sistema de gestión a partir de data/proyecto-${Doc.e(m.numeroLista)}.json.
            Última modificación de los datos: ${Doc.e(m.actualizado ? new Date(m.actualizado).toLocaleString("es-CL") : "sin cambios")}.</p>
        </section>`;

        const s1 = `<section><h2>1 Planificación y gestión</h2>
            <p>Avance del proyecto: <strong>${r.avance} %</strong> · Tareas: ${Object.entries(r.tareasEstado).map(([k, v]) => `${v} ${k.toLowerCase()}`).join(", ")}.</p>
            <h3>1.1 Hitos</h3>${Doc.tabla([["id", "ID"], ["nombre", "Hito"], ["fecha", "Fecha"], ["descripcion", "Criterio"],
                [(h) => Calc.avance(d.tareas.filter((t) => t.hito === h.id)) + " %", "Avance"]], d.hitos)}
            <h3>1.2 Tareas por rol y cronograma</h3>${Doc.tabla([["id", "ID"], ["nombre", "Tarea"], ["hito", "Hito"], ["rol", "Rol"],
                ["responsable", "Responsable"], ["inicio", "Inicio"], ["fin", "Término"], ["dependencia", "Depende de"], ["estado", "Estado"]], d.tareas)}
            ${cronograma(d.tareas)}
            <h3>1.3 Resumen por rol</h3>${Doc.tabla([[(x) => x[0], "Rol"], [(x) => x[1], "Tareas"],
                [(x) => d.tareas.filter((t) => t.rol === x[0]).map((t) => t.id).join(", "), "IDs"]], Object.entries(r.tareasRol))}
        </section>`;

        const s2 = `<section><h2>2 Problemática, características, requerimientos, dependencias y limitaciones</h2>
            <h3>2.1 Contexto</h3><p>${Doc.e(p.contexto)}</p>
            <h3>2.2 Actores</h3>${Doc.tabla([["nombre", "Actor"], ["rol", "Rol"], ["impacto", "Impacto"]], p.actores)}
            <h3>2.3 Procesos afectados</h3>${Doc.tabla([["nombre", "Proceso"], ["impacto", "Impacto"]], p.procesos)}
            <h3>2.4 Necesidades críticas</h3><ul>${p.necesidades.map((n) => `<li>${Doc.e(n)}</li>`).join("")}</ul>
            <h3>2.5 Características clave</h3>${Doc.tabla([["nombre", "Característica"], ["descripcion", "Descripción"], ["diseno", "Influencia en el diseño"]], p.caracteristicas)}
            <h3>2.6 Requerimientos funcionales y no funcionales</h3>${Doc.tabla([["id", "ID"], ["tipo", "Tipo"], ["descripcion", "Requerimiento"],
                ["controles", "Controles NIST"], ["prioridad", "Prioridad"]], d.requerimientos)}
            <h3>2.7 Dependencias</h3>${Doc.tabla([["nombre", "Dependencia"], ["impacto", "Impacto en la arquitectura"]], p.dependencias)}
            <h3>2.8 Limitaciones</h3>${Doc.tabla([["nombre", "Limitación"], ["impacto", "Impacto y compensación"]], p.limitaciones)}
        </section>`;

        const s = d.seleccion;
        const s3 = `<section><h2>3 Alternativas cloud, tabla comparativa y selección</h2>
            <h3>3.1 Tabla comparativa</h3>${tablaComparativa(d.alternativas)}
            <h3>3.2 Selección: ${Doc.e(s.proveedor)} · ${Doc.e(s.zonaDisponibilidad)}</h3><p>${Doc.e(s.justificacion)}</p>
            <h3>3.3 Zona de disponibilidad</h3><p>${Doc.e(s.zonaJustificacion)}</p>
            <h3>3.4 Coherencia con Gobierno TI</h3><p>${Doc.e(s.gobiernoTI)}</p>
        </section>`;

        const s4 = `<section><h2>4 Controles NIST SP 800-53 Rev. 5</h2>
            <h3>4.1 Componentes con control de acceso</h3>${Doc.tabla([["nombre", "Componente"], ["tipo", "Capa"], ["control", "Control de acceso"], ["rol", "Rol protector"]], d.componentes)}
            <h3>4.2 Controles seleccionados y justificación</h3>${Doc.tabla([["codigo", "Código"], ["nombre", "Control"], ["capa", "Capa"],
                ["riesgo", "Riesgo mitigado"], ["punto", "Punto de aplicación"], ["requerimientos", "Req."], ["evidencias", "Evidencias"], ["estado", "Estado"]], d.controles)}
            <h3>4.3 Integración por capas</h3>${Doc.tabla([[(c) => c, "Capa"], [(c) => d.controles.filter((x) => x.capa === c).length, "N.°"],
                [(c) => d.controles.filter((x) => x.capa === c).map((x) => x.codigo).join(", "), "Controles"]], CAPAS)}
        </section>`;

        const fig = (cods) => opcionesPDF.capturas
            ? `<div class="figuras">${cods.filter((c) => evid[c]).map((c) => {
                const b = [...d.bitacora, ...d.pruebas].find((x) => (x.evidencias || []).includes(evid[c]));
                return Doc.figura(evid[c], `${c} · ${b ? b.titulo : ""}`, b ? `${b.tarea}${b.nist ? " · " + b.nist.join(", ") : ""}` : "");
            }).join("")}</div>` : "";
        const s5 = `<section><h2>5 Implementación</h2>
            <h3>5.1 Topología</h3>${Doc.tabla([["componente", "Componente"], ["valor", "Configuración"]], im.topologia || [])}
            <h3>5.2 Security Groups</h3>${Doc.tabla([["sg", "Security Group"], ["puerto", "Entrada"], ["origen", "Origen"], ["motivo", "Motivo"]], im.securityGroups || [])}
            ${fig(["E12", "E13", "E14"])}
            <h3>5.3 Endurecimiento de sistemas operativos</h3>${Doc.tabla([["area", "Área"], ["detalle", "Configuración"], [(x) => refsTxt(x.evidencias), "Evidencias"]], im.endurecimiento || [])}
            <h3>5.4 Disponibilidad y respaldo</h3>${Doc.tabla([["accion", "Acción"], ["detalle", "Detalle"], [(x) => refsTxt(x.evidencias), "Evidencias"]], im.disponibilidad || [])}
            <h3>5.5 Bitácora de implementación y evidencias</h3>
            ${d.bitacora.map((b) => `<div class="evidencia">
                <p><strong>${Doc.e(b.id)} · ${Doc.e(b.titulo)}</strong><br>
                <span class="meta">${Doc.e(b.fecha)} · Rol: ${Doc.e(b.rol)} · Tarea: ${Doc.e(b.tarea)} ${Doc.e(tareaNombre(b.tarea))} · NIST: ${Doc.e(Doc.lista(b.nist))}</span></p>
                <p>${Doc.e(b.descripcion)}</p>${b.comando ? `<code>${Doc.e(b.comando)}</code>` : ""}
                ${opcionesPDF.capturas ? (b.evidencias || []).map((e) => `<img class="captura" src="${Doc.e(new URL(e, location.href).href)}" alt="${Doc.e(b.id)}">`).join("") : `<p class="meta">Captura: ${Doc.e((b.evidencias || []).map((e) => e.split("/").pop()).join(", "))}</p>`}
            </div>`).join("")}
        </section>`;

        const s6 = `<section><h2>6 Validación</h2>
            <p>Pruebas aprobadas: <strong>${r.aprobadas}</strong> · Fallidas: <strong>${r.fallidas}</strong>.</p>
            <h3>6.1 Pruebas</h3>
            ${d.pruebas.map((t) => `<div class="evidencia">
                <p><strong>${Doc.e(t.id)} · ${Doc.e(t.titulo)}</strong> <span class="estado">${Doc.e(t.resultado)}</span><br>
                <span class="meta">${Doc.e(t.fecha)} · Rol: ${Doc.e(t.rol)} · NIST: ${Doc.e(Doc.lista(t.nist))}</span></p>
                <p><b>Objetivo:</b> ${Doc.e(t.objetivo)}</p>
                <p><b>Comando:</b> <code>${Doc.e(t.comando)}</code></p>
                <p><b>Esperado:</b> ${Doc.e(t.esperado)}<br><b>Obtenido:</b> ${Doc.e(t.obtenido)}</p>
                ${opcionesPDF.capturas ? (t.evidencias || []).map((e) => `<img class="captura" src="${Doc.e(new URL(e, location.href).href)}" alt="${Doc.e(t.id)}">`).join("") : ""}
            </div>`).join("")}
            <h3>6.2 Verificación de controles</h3>${Doc.tabla([["codigo", "Control"], ["capa", "Capa"],
                [(c) => verificaControl(c.codigo).map((x) => x.id).join(", ") || "Por evidencia", "Pruebas"], ["evidencias", "Evidencias"]], d.controles)}
            <h3>6.3 Hallazgos y contraste con requerimientos y NIST</h3>${Doc.tabla([["id", "ID"], ["titulo", "Hallazgo"], ["tipo", "Tipo"],
                ["requerimiento", "RF/RNF"], ["control", "NIST"], ["impacto", "Impacto"], ["correccion", "Corrección / mejora"], ["estado", "Estado"]], d.hallazgos)}
        </section>`;

        const s7 = `<section><h2>7 Evaluación final</h2>
            <h3>7.1 Análisis CIA</h3>${Doc.tabla([["dimension", "Dimensión"], ["controles", "Controles"], ["verificacion", "Verificación"], ["impacto", "Impacto operativo"]], d.cia)}
            <h3>7.2 Riesgos residuales</h3>${Doc.tabla([["id", "ID"], ["riesgo", "Riesgo"], ["impacto", "Impacto"], ["probabilidad", "Prob."],
                ["nivel", "Nivel"], ["continuidad", "Impacto en la continuidad"], ["mejora", "Mejora"], ["control", "NIST"]], d.riesgos)}
            <h3>7.3 Coherencia con Gobierno TI</h3>${Doc.tabla([["dominio", "Dominio"], ["practica", "Práctica"], ["evidencia", "Evidencia"], ["coherencia", "Coherencia"]], d.gobierno)}
            <h3>7.4 Acciones de mejora</h3>${Doc.tabla([["id", "ID"], ["accion", "Acción"], ["riesgo", "Riesgo"], ["control", "NIST"],
                ["gobierno", "Gob. TI"], ["impacto", "Impacto esperado"], ["evidencia", "Evidencia de cumplimiento"], ["prioridad", "Prioridad"]], d.mejoras)}
        </section>`;

        const base = new URL("assets/inacap/", location.href).href;
        const pagina = (html, clase) => `<table class="pagina ${clase || ""}">
            <thead><tr><td><div class="esp-cab"></div></td></tr></thead>
            <tfoot><tr><td><div class="esp-pie"></div></td></tr></tfoot>
            <tbody><tr><td class="contenido">${html}</td></tr></tbody></table>`;
        const contraportada = `<div class="contraportada"><img src="${base}contraportada.png" alt="INACAP"></div>`;

        return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
            <title>TI3062-${Doc.e(m.numeroLista)} · Documento técnico · ${Doc.e(m.estudiante)}</title>
            <style>${Doc.css()}</style></head><body>
            <div class="cab-fija"><img src="${base}cabecera.jpg" alt=""></div>
            <div class="pie-fijo"><span>TI3062-${Doc.e(m.numeroLista)} · ${Doc.e(m.estudiante)} · Documento técnico generado el ${Doc.e(ahora.toLocaleDateString("es-CL"))}</span>
                <img src="${base}pie.jpg" alt=""></div>
            ${pagina(s0, "primera")}${[s1, s2, s3, s4, s5, s6, s7].map((x) => pagina(x)).join("")}${pagina(contraportada)}
            </body></html>`;
    },

    css() {
        return `
        @page { size: A4; margin: 0; }
        * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        html, body { margin: 0; }
        body { font-family: Tahoma, Verdana, "Segoe UI", Arial, sans-serif; font-size: 10pt; color: #222; line-height: 1.45; }

        /* Cabecera y pie de la plantilla, repetidos en cada página */
        .cab-fija { position: fixed; top: 0; left: 0; width: 210mm; }
        .cab-fija img { width: 210mm; display: block; }
        .pie-fijo { position: fixed; bottom: 0; left: 0; width: 210mm; }
        .pie-fijo span { display: block; text-align: right; font-size: 7pt; color: #777; padding: 0 15mm 1.5mm; }
        .pie-fijo img { width: 210mm; height: 2.4mm; display: block; }

        /* Cada sección es una tabla: thead y tfoot reservan el espacio de la cabecera y el pie en cada página */
        table.pagina { width: 210mm; table-layout: fixed; border-collapse: collapse; border: 0; margin: 0; break-before: page; }
        table.pagina.primera { break-before: auto; }
        table.pagina > thead > tr > td, table.pagina > tfoot > tr > td, table.pagina > tbody > tr > td.contenido
            { border: 0; padding: 0; background: none; }
        .esp-cab { height: 46mm; }
        .esp-pie { height: 14mm; }
        td.contenido { padding: 0 15mm !important; vertical-align: top; }

        /* Portada */
        .portada { padding-top: 18mm; }
        .portada .linea { border: 0; border-top: 1.2px solid #EE0000; margin: 0 0 14mm; }
        .portada .linea + table, .portada h1 + .subtitulo { margin-top: 0; }
        .portada h1 { font-size: 18pt; font-weight: bold; text-transform: uppercase; color: #EE0000; text-align: center; margin: 0 0 8mm; }
        .portada .subtitulo { font-size: 16pt; color: #EE0000; text-align: center; margin: 0 0 4mm; }
        .portada .subtitulo2 { font-size: 12pt; color: #EE0000; text-align: center; margin: 0 0 14mm; }
        .portada table.datos { width: auto; margin-top: 20mm; font-size: 10pt; }
        .portada table.datos th, .portada table.datos td { border: 0; background: none; color: #222; padding: 1.2mm 4mm 1.2mm 0; font-weight: normal; }
        .portada .nota { color: #777; font-size: 8pt; margin-top: 18mm; }

        /* Contraportada */
        .contraportada { text-align: center; padding-top: 35mm; }
        .contraportada img { width: 95mm; }

        /* Títulos con el estilo de la plantilla */
        h2 { font-size: 15pt; font-weight: normal; color: #EE0000; text-align: center; margin: 2mm 0 5mm; break-after: avoid; }
        h3 { font-size: 12pt; font-weight: normal; color: #EE0000; margin: 6mm 0 2.5mm; break-after: avoid; }
        p { margin: 0 0 2.5mm; }
        ul { margin: 0 0 3mm; padding-left: 0; list-style: none; }
        ul li::before { content: "- "; }

        /* Tablas de datos */
        .contenido table:not(.datos) { width: 100%; border-collapse: collapse; margin: 1.5mm 0 4mm; font-size: 8.2pt; }
        .contenido table:not(.datos) th, .contenido table:not(.datos) td { border: 1px solid #d9d9d9; padding: 1.3mm 1.6mm; text-align: left; vertical-align: top; }
        .contenido table:not(.datos) th { background: #EE0000; color: #fff; font-weight: bold; }
        .contenido table:not(.datos) tr:nth-child(even) td { background: #f6f6f6; }
        .contenido tr { break-inside: avoid; }
        td.seleccionada { background: #fdeaea !important; }

        code { display: block; background: #f4f4f4; border-left: 3px solid #EE0000; padding: 1.5mm 2mm; font-size: 7.8pt;
               white-space: pre-wrap; word-break: break-word; font-family: Consolas, "Courier New", monospace; margin: 1.5mm 0; }
        p code { display: inline; border: 0; padding: 0 1mm; }
        .evidencia { border-left: 2px solid #EE0000; padding: 0.5mm 0 1mm 3mm; margin: 0 0 4mm; }
        .evidencia > p:first-child { break-after: avoid; }
        img.captura { break-inside: avoid; }
        .evidencia p { margin: 0.8mm 0; }
        .meta { color: #666; font-size: 8pt; }
        .estado { background: #e7f4ec; color: #22603a; border-radius: 3mm; padding: 0 2mm; font-size: 8pt; }
        img.captura { display: block; max-width: 100%; max-height: 90mm; margin: 1.5mm 0; border: 1px solid #d9d9d9; }
        .figuras { display: flex; flex-wrap: wrap; gap: 3mm; }
        figure { margin: 0; width: 48%; break-inside: avoid; }
        figure img { width: 100%; border: 1px solid #d9d9d9; }
        figcaption { font-size: 7.5pt; color: #666; }

        /* Cronograma */
        .gantt { display: grid; gap: 2px; font-size: 7pt; margin: 2mm 0 4mm; }
        .gantt-fila { display: grid; grid-template-columns: 52mm repeat(var(--dias), 1fr); gap: 2px; align-items: center; }
        .gantt-cab span { text-align: center; color: #666; }
        .gantt-nombre { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .gantt-barra { height: 3mm; border-radius: 1mm; background: #bbb; }
        .gantt-barra.ok { background: #EE0000; } .gantt-barra.medio { background: #f28b82; } .gantt-barra.mal { background: #555; }`;
    },

    // Imprime el documento en un iframe oculto (evita bloqueos de ventanas emergentes).
    imprimir() {
        const iframe = document.createElement("iframe");
        iframe.className = "iframe-impresion";
        document.body.appendChild(iframe);
        const doc = iframe.contentDocument;
        doc.open();
        doc.write(Doc.generarHTML());
        doc.close();
        const imgs = [...doc.images];
        const listo = Promise.all(imgs.map((img) => img.complete ? null : new Promise((ok) => { img.onload = img.onerror = ok; })));
        listo.then(() => {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
            setTimeout(() => iframe.remove(), 1000);
        });
    },
};

// Pruebas que verifican un control (coincidencia por código o por su familia con mejora).
function verificaControl(cod) {
    return Store.data.pruebas.filter((p) => (p.nist || []).some((n) => n === cod || n.startsWith(cod + "(") || cod.startsWith(n + "(")));
}

Vistas.documento = (main) => {
    const d = Store.data;
    const r = Calc.resumen();
    main.insertAdjacentHTML("beforeend", `
        <p class="intro">El documento se construye en el momento con los datos registrados en el sistema.
        Si modificas cualquier dato y vuelves a generar, el PDF refleja el cambio.</p>
        <div class="tarjeta">
            <label class="check"><input type="checkbox" id="op-capturas" ${opcionesPDF.capturas ? "checked" : ""}>
                Incluir las capturas de evidencia (${r.evidencias})</label>
            <div class="acciones-doc">
                <button class="primario" id="btn-pdf">Generar PDF</button>
                <button class="secundario" id="btn-vista">Vista previa</button>
            </div>
            <p class="texto-suave">En el diálogo de impresión elige <strong>Destino: Guardar como PDF</strong>, tamaño A4 y activa
            <strong>Gráficos de fondo</strong>.</p>
        </div>
        <h3>Contenido</h3>
        <ol start="0" class="indice">
            <li>Portada: ${UI.esc(d.meta.estudiante)}, N° ${UI.esc(d.meta.numeroLista)}, fecha de generación y URLs</li>
            <li>Planificación y gestión: ${d.hitos.length} hitos, ${d.tareas.length} tareas, avance ${r.avance} %</li>
            <li>Problemática: ${d.problematica.actores.length} actores, ${d.problematica.caracteristicas.length} características, ${d.requerimientos.length} requerimientos</li>
            <li>Alternativas cloud: ${d.alternativas.length} proveedores y selección de ${UI.esc(d.seleccion.proveedor)}</li>
            <li>Controles NIST: ${d.componentes.length} componentes y ${d.controles.length} controles en ${Object.keys(r.ctrlCapa).length} capas</li>
            <li>Implementación: topología, Security Groups, endurecimiento, disponibilidad y ${d.bitacora.length} entradas de bitácora</li>
            <li>Validación: ${d.pruebas.length} pruebas (${r.aprobadas} aprobadas) y ${d.hallazgos.length} hallazgos</li>
            <li>Evaluación final: CIA, ${d.riesgos.length} riesgos residuales, Gobierno TI y ${d.mejoras.length} mejoras</li>
        </ol>
        <div id="vista-previa"></div>`);

    main.querySelector("#op-capturas").onchange = (e) => (opcionesPDF.capturas = e.target.checked);
    main.querySelector("#btn-pdf").onclick = () => Doc.imprimir();
    main.querySelector("#btn-vista").onclick = () => {
        const cont = main.querySelector("#vista-previa");
        cont.innerHTML = `<iframe class="vista-doc" title="Vista previa del documento"></iframe>`;
        const f = cont.querySelector("iframe");
        f.contentDocument.open();
        f.contentDocument.write(Doc.generarHTML());
        f.contentDocument.close();
    };
};
