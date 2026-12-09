// validacion.js — Pruebas, verificación de controles, hallazgos, análisis CIA,
// riesgos residuales, Gobierno TI y acciones de mejora.

const NIVELES = ["Alto", "Medio", "Bajo"];

Vistas.validacion = (main) => {
    const d = Store.data;

    UI.tabla(main, {
        titulo: "Pruebas de validación", datos: () => d.pruebas,
        campos: [
            { k: "id", l: "ID" }, { k: "titulo", l: "Prueba" }, { k: "objetivo", l: "Objetivo", t: "area" },
            { k: "comando", l: "Comando ejecutado", t: "area" }, { k: "esperado", l: "Resultado esperado", t: "area" },
            { k: "obtenido", l: "Resultado obtenido", t: "area" },
            { k: "resultado", l: "Resultado", t: "select", op: ["Aprobada", "Fallida"] },
            { k: "nist", l: "Controles NIST", t: "lista" }, { k: "evidencias", l: "Capturas", t: "lista" },
            { k: "fecha", l: "Fecha", t: "fecha" },
        ],
        columnas: ["id", "titulo", "esperado", "obtenido", "nist", "evidencias", "resultado"],
        celdas: {
            id: (v) => `<strong>${UI.esc(v)}</strong>`,
            resultado: (v) => UI.badge(v),
            evidencias: (v) => UI.refs((v || []).map((e) => e.split("/").pop().split("_")[0])),
            obtenido: (v) => `<div class="celda-larga">${UI.esc(v)}</div>`,
        },
    });

    // Verificación de controles: cada control implementado y las pruebas que lo verifican.
    const verifica = (cod) => d.pruebas.filter((p) => (p.nist || []).some((n) => n === cod || n.startsWith(cod + "(") || cod.startsWith(n + "(")));
    main.insertAdjacentHTML("beforeend", `<h3>Verificación de controles</h3>
        <div class="tabla-scroll"><table><thead><tr><th>Control</th><th>Capa</th><th>Pruebas que lo verifican</th><th>Evidencias</th></tr></thead><tbody>
        ${d.controles.map((c) => {
            const ps = verifica(c.codigo);
            return `<tr><td><strong>${UI.esc(c.codigo)}</strong> ${UI.esc(c.nombre)}</td><td>${UI.esc(c.capa)}</td>
                <td>${ps.length ? ps.map((p) => `<span class="chip">${UI.esc(p.id)}</span>`).join(" ") : `<span class="texto-suave">Verificado por evidencia</span>`}</td>
                <td>${UI.refs(c.evidencias)}</td></tr>`;
        }).join("")}</tbody></table></div>`);

    UI.tabla(main, {
        titulo: "Hallazgos", prefijo: "HZ", datos: () => d.hallazgos,
        campos: [
            { k: "id", l: "ID" }, { k: "titulo", l: "Hallazgo" },
            { k: "tipo", l: "Tipo", t: "select", op: ["Falla", "Desviación", "Comportamiento esperado", "Riesgo"] },
            { k: "descripcion", l: "Descripción", t: "area" }, { k: "requerimiento", l: "RF / RNF" },
            { k: "control", l: "Control NIST" }, { k: "impacto", l: "Impacto", t: "area" },
            { k: "correccion", l: "Corrección o mejora", t: "area" },
            { k: "estado", l: "Estado", t: "select", op: ["Corregido", "Aceptado", "Abierto"] },
        ],
        columnas: ["id", "titulo", "tipo", "requerimiento", "control", "impacto", "correccion", "estado"],
        celdas: { tipo: (v) => UI.badge(v), estado: (v) => UI.badge(v), correccion: (v) => `<div class="celda-larga">${UI.esc(v)}</div>` },
    });

    UI.tabla(main, {
        titulo: "Análisis CIA", datos: () => d.cia,
        campos: [
            { k: "dimension", l: "Dimensión", t: "select", op: ["Confidencialidad", "Integridad", "Disponibilidad"] },
            { k: "controles", l: "Controles que la protegen", t: "area" },
            { k: "verificacion", l: "Cómo se verificó", t: "area" }, { k: "impacto", l: "Impacto operativo", t: "area" },
        ],
    });

    UI.tabla(main, {
        titulo: "Riesgos residuales", prefijo: "RR", datos: () => d.riesgos,
        campos: [
            { k: "id", l: "ID" }, { k: "riesgo", l: "Riesgo", t: "area" },
            { k: "impacto", l: "Impacto", t: "select", op: NIVELES },
            { k: "probabilidad", l: "Probabilidad", t: "select", op: ["Alta", "Media", "Baja"] },
            { k: "nivel", l: "Nivel", t: "select", op: NIVELES },
            { k: "continuidad", l: "Impacto en la continuidad", t: "area" },
            { k: "mejora", l: "Acción de mejora" }, { k: "control", l: "Control NIST" },
        ],
        celdas: { impacto: (v) => UI.badge(v), nivel: (v) => UI.badge(v) },
    });

    UI.tabla(main, {
        titulo: "Coherencia con Gobierno TI", datos: () => d.gobierno,
        campos: [
            { k: "dominio", l: "Dominio", t: "select", op: ["Identidad", "Acceso", "Monitoreo", "Continuidad", "Respaldo"] },
            { k: "practica", l: "Práctica implementada", t: "area" }, { k: "evidencia", l: "Evidencia" },
            { k: "coherencia", l: "Coherencia", t: "area" },
        ],
        celdas: { evidencia: (v) => UI.refs(v) },
    });

    UI.tabla(main, {
        titulo: "Acciones de mejora", prefijo: "M", datos: () => d.mejoras,
        campos: [
            { k: "id", l: "ID" }, { k: "accion", l: "Acción", t: "area" }, { k: "riesgo", l: "Riesgo residual" },
            { k: "control", l: "Control NIST" },
            { k: "gobierno", l: "Dominio Gobierno TI", t: "select", op: ["Identidad", "Acceso", "Monitoreo", "Continuidad", "Respaldo"] },
            { k: "impacto", l: "Impacto esperado", t: "area" }, { k: "evidencia", l: "Evidencia de cumplimiento", t: "area" },
            { k: "prioridad", l: "Prioridad", t: "select", op: ["Alta", "Media", "Baja"] },
        ],
        celdas: { prioridad: (v) => UI.badge(v) },
    });
};
