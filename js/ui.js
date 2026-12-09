// ui.js — utilidades de interfaz compartidas por todos los módulos:
// escape de HTML, etiquetas, enlaces a evidencias y un editor genérico de tablas (agregar / editar / eliminar).

const UI = {
    // Escapa texto para insertarlo en HTML de forma segura.
    esc(v) {
        return String(v ?? "")
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    },

    // Etiqueta de color según el valor (estado, resultado, nivel, tipo).
    badge(v) {
        const t = String(v ?? "");
        const ok = ["Completada", "Aprobada", "Implementado", "Corregido", "Bajo", "Comportamiento esperado", "Aceptado"];
        const medio = ["En curso", "Medio", "Desviación", "Media", "Abierto"];
        const mal = ["Pendiente", "Fallida", "Alto", "Alta", "Falla", "Riesgo", "No implementado"];
        const cls = ok.includes(t) ? "ok" : medio.includes(t) ? "medio" : mal.includes(t) ? "mal" : "";
        return `<span class="badge ${cls}">${UI.esc(t)}</span>`;
    },

    // Mapa código de evidencia -> ruta del archivo, construido desde la bitácora y las pruebas.
    mapaEvidencias() {
        const mapa = {};
        const d = Store.data;
        [...(d.bitacora || []), ...(d.pruebas || [])].forEach((e) =>
            (e.evidencias || []).forEach((ruta) => {
                const cod = ruta.split("/").pop().split("_")[0];
                mapa[cod] = ruta;
            })
        );
        return mapa;
    },

    // Convierte una lista de códigos ("E41", "P7b") en enlaces que abren la captura.
    refs(codigos) {
        const mapa = UI.mapaEvidencias();
        const lista = Array.isArray(codigos) ? codigos : String(codigos || "").split(/[,\s]+/);
        return lista.filter(Boolean).map((c) => mapa[c]
            ? `<a class="ref" href="${UI.esc(mapa[c])}" target="_blank" rel="noopener">${UI.esc(c)}</a>`
            : `<span class="ref">${UI.esc(c)}</span>`).join(" ");
    },

    // Miniatura de una evidencia (abre la imagen completa en otra pestaña).
    miniatura(ruta, alt) {
        return `<a href="${UI.esc(ruta)}" target="_blank" rel="noopener" class="mini">
            <img src="${UI.esc(ruta)}" alt="${UI.esc(alt || ruta)}" loading="lazy"></a>`;
    },

    // Texto largo editable (por ejemplo, el contexto de la problemática).
    textoEditable(cont, obj, clave, titulo) {
        const div = document.createElement("div");
        div.className = "tarjeta";
        div.innerHTML = `<div class="tarjeta-cab"><strong>${UI.esc(titulo)}</strong>
            <button class="secundario mini-btn">Editar</button></div>
            <p class="texto-largo">${UI.esc(obj[clave])}</p>`;
        div.querySelector("button").onclick = () =>
            UI.formulario(titulo, [{ k: clave, l: titulo, t: "area" }], { [clave]: obj[clave] }, (vals) => {
                obj[clave] = vals[clave];
                Store.save();
                mostrar();
            });
        cont.appendChild(div);
    },

    // Editor genérico de una lista de objetos.
    // cfg: { titulo, datos: () => array, campos: [{k, l, t, op}], columnas: [k], celdas: {k: fn},
    //        prefijo, filtro: fn, vacio }
    tabla(cont, cfg) {
        const sec = document.createElement("section");
        sec.className = "bloque";
        const lista = cfg.datos();
        const filas = cfg.filtro ? lista.filter(cfg.filtro) : lista;
        const cols = cfg.columnas || cfg.campos.map((c) => c.k);
        const etiqueta = (k) => (cfg.campos.find((c) => c.k === k) || {}).l || k;
        const celda = (fila, k) => {
            if (cfg.celdas && cfg.celdas[k]) return cfg.celdas[k](fila[k], fila);
            const v = fila[k];
            if (Array.isArray(v)) return UI.esc(v.join(", "));
            if (typeof v === "boolean") return v ? "Sí" : "No";
            return UI.esc(v);
        };
        sec.innerHTML = `
            <div class="bloque-cab">
                ${cfg.titulo ? `<h3>${UI.esc(cfg.titulo)} <span class="contador">${filas.length}</span></h3>` : ""}
                <button class="primario mini-btn" data-accion="agregar">+ Agregar</button>
            </div>
            <div class="tabla-scroll"><table>
                <thead><tr>${cols.map((k) => `<th>${UI.esc(etiqueta(k))}</th>`).join("")}<th></th></tr></thead>
                <tbody>${filas.length ? filas.map((f) => `<tr>${cols.map((k) => `<td>${celda(f, k)}</td>`).join("")}
                    <td class="acciones-fila">
                        <button class="secundario mini-btn" data-accion="editar" data-i="${lista.indexOf(f)}">Editar</button>
                        <button class="peligro mini-btn" data-accion="eliminar" data-i="${lista.indexOf(f)}">✕</button>
                    </td></tr>`).join("")
                    : `<tr><td colspan="${cols.length + 1}" class="pendiente">${cfg.vacio || "Sin registros."}</td></tr>`}
                </tbody></table></div>`;

        sec.addEventListener("click", (ev) => {
            const b = ev.target.closest("button[data-accion]");
            if (!b) return;
            const i = Number(b.dataset.i);
            if (b.dataset.accion === "agregar") {
                const nuevo = {};
                cfg.campos.forEach((c) => (nuevo[c.k] = c.t === "lista" ? [] : c.t === "bool" ? false : c.def ?? ""));
                if (cfg.prefijo) nuevo.id = Store.nextId(cfg.prefijo, lista);
                UI.formulario(`Agregar · ${cfg.titulo || ""}`, cfg.campos, nuevo, (vals) => {
                    lista.push(Object.assign(nuevo, vals));
                    Store.save();
                    mostrar();
                });
            } else if (b.dataset.accion === "editar") {
                UI.formulario(`Editar · ${cfg.titulo || ""}`, cfg.campos, lista[i], (vals) => {
                    Object.assign(lista[i], vals);
                    Store.save();
                    mostrar();
                });
            } else if (b.dataset.accion === "eliminar") {
                const nombre = lista[i].id || lista[i].codigo || lista[i].nombre || "este registro";
                if (confirm(`¿Eliminar ${nombre}?`)) {
                    lista.splice(i, 1);
                    Store.save();
                    mostrar();
                }
            }
        });
        cont.appendChild(sec);
    },

    // Ventana modal con un formulario construido desde la definición de campos.
    formulario(titulo, campos, valores, alGuardar) {
        const fondo = document.createElement("div");
        fondo.className = "modal-fondo";
        const control = (c) => {
            const v = valores[c.k];
            const id = `f-${c.k}`;
            if (c.t === "area") return `<textarea id="${id}" rows="4">${UI.esc(v)}</textarea>`;
            if (c.t === "select") return `<select id="${id}">${c.op.map((o) =>
                `<option ${o === v ? "selected" : ""}>${UI.esc(o)}</option>`).join("")}</select>`;
            if (c.t === "lista") return `<input id="${id}" value="${UI.esc((v || []).join(", "))}" placeholder="Separar con comas">`;
            if (c.t === "bool") return `<select id="${id}"><option value="1" ${v ? "selected" : ""}>Sí</option>
                <option value="0" ${!v ? "selected" : ""}>No</option></select>`;
            const tipo = c.t === "fecha" ? "date" : c.t === "numero" ? "number" : "text";
            return `<input id="${id}" type="${tipo}" step="any" value="${UI.esc(v)}">`;
        };
        fondo.innerHTML = `<div class="modal">
            <h3>${UI.esc(titulo)}</h3>
            <form>${campos.map((c) => `<label for="f-${c.k}">${UI.esc(c.l || c.k)}</label>${control(c)}`).join("")}
            <div class="modal-acciones">
                <button type="button" class="secundario" data-cerrar>Cancelar</button>
                <button type="submit" class="primario">Guardar</button>
            </div></form></div>`;
        const cerrar = () => fondo.remove();
        fondo.querySelector("[data-cerrar]").onclick = cerrar;
        fondo.addEventListener("click", (e) => { if (e.target === fondo) cerrar(); });
        fondo.querySelector("form").onsubmit = (e) => {
            e.preventDefault();
            const vals = {};
            campos.forEach((c) => {
                const raw = fondo.querySelector(`#f-${c.k}`).value;
                vals[c.k] = c.t === "lista" ? raw.split(",").map((s) => s.trim()).filter(Boolean)
                    : c.t === "numero" ? Number(raw)
                    : c.t === "bool" ? raw === "1"
                    : raw.trim();
            });
            alGuardar(vals);
            cerrar();
        };
        document.body.appendChild(fondo);
        const primero = fondo.querySelector("input, textarea, select");
        if (primero) primero.focus();
    },

    // Tarjeta de indicador para el panel.
    kpi(valor, etiqueta, detalle) {
        return `<div class="kpi"><div class="kpi-valor">${valor}</div>
            <div class="kpi-etiqueta">${UI.esc(etiqueta)}</div>
            ${detalle ? `<div class="kpi-detalle">${detalle}</div>` : ""}</div>`;
    },

    // Barra horizontal proporcional.
    barra(etiqueta, valor, total, clase) {
        const pct = total ? Math.round((valor / total) * 100) : 0;
        return `<div class="barra-fila"><span class="barra-etq">${UI.esc(etiqueta)}</span>
            <div class="barra"><div class="barra-relleno ${clase || ""}" style="width:${pct}%"></div></div>
            <span class="barra-num">${valor}</span></div>`;
    },

    // Agrupa una lista contando por una clave.
    contar(lista, clave) {
        return lista.reduce((acc, x) => {
            const k = typeof clave === "function" ? clave(x) : x[clave];
            acc[k] = (acc[k] || 0) + 1;
            return acc;
        }, {});
    },
};
