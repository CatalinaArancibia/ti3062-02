// planificacion.js — Hitos y tareas con responsable, fechas, dependencia, estado, rol y cronograma.

const ROLES = ["administración", "desarrollo", "auditoría"];
const ESTADOS = ["Pendiente", "En curso", "Completada"];

// Cronograma (Gantt) calculado desde las fechas de inicio y término de cada tarea.
function cronograma(tareas) {
    const fechas = tareas.flatMap((t) => [t.inicio, t.fin]).filter(Boolean).sort();
    if (!fechas.length) return "";
    const dia = 86400000;
    const ini = Date.parse(fechas[0]);
    const n = Math.round((Date.parse(fechas[fechas.length - 1]) - ini) / dia) + 1;
    const dias = Array.from({ length: n }, (_, i) => new Date(ini + i * dia));
    const fmt = (f) => `${String(f.getUTCDate()).padStart(2, "0")}/${String(f.getUTCMonth() + 1).padStart(2, "0")}`;
    return `<div class="gantt" style="--dias:${n}">
        <div class="gantt-fila gantt-cab"><span></span>${dias.map((f) => `<span>${fmt(f)}</span>`).join("")}</div>
        ${tareas.map((t) => {
            const a = Math.round((Date.parse(t.inicio) - ini) / dia) + 2;
            const b = Math.round((Date.parse(t.fin) - ini) / dia) + 3;
            const cls = t.estado === "Completada" ? "ok" : t.estado === "En curso" ? "medio" : "mal";
            return `<div class="gantt-fila"><span class="gantt-nombre" title="${UI.esc(t.nombre)}">${UI.esc(t.id)} ${UI.esc(t.nombre)}</span>
                <div class="gantt-barra ${cls}" style="grid-column:${a} / ${b}" title="${UI.esc(t.rol)} · ${UI.esc(t.estado)}"></div></div>`;
        }).join("")}</div>`;
}

Vistas.planificacion = (main) => {
    const d = Store.data;
    const avance = Calc.avance(d.tareas || []);
    main.insertAdjacentHTML("beforeend", `<p class="intro">Avance calculado: <strong>${avance} %</strong>
        (completada = 100 %, en curso = 50 %, pendiente = 0 %).</p>`);

    UI.tabla(main, {
        titulo: "Hitos", prefijo: "H",
        datos: () => d.hitos,
        campos: [
            { k: "id", l: "ID" }, { k: "nombre", l: "Hito" }, { k: "fecha", l: "Fecha", t: "fecha" },
            { k: "descripcion", l: "Criterio de cumplimiento", t: "area" },
        ],
        celdas: { fecha: (v) => `<span class="nowrap">${UI.esc(v)}</span>` },
    });

    UI.tabla(main, {
        titulo: "Tareas", prefijo: "T",
        datos: () => d.tareas,
        campos: [
            { k: "id", l: "ID" }, { k: "nombre", l: "Tarea" },
            { k: "hito", l: "Hito", t: "select", op: d.hitos.map((h) => h.id) },
            { k: "rol", l: "Rol", t: "select", op: ROLES },
            { k: "responsable", l: "Responsable" },
            { k: "inicio", l: "Inicio", t: "fecha" }, { k: "fin", l: "Término", t: "fecha" },
            { k: "dependencia", l: "Depende de" },
            { k: "estado", l: "Estado", t: "select", op: ESTADOS },
            { k: "descripcion", l: "Descripción", t: "area" },
        ],
        columnas: ["id", "nombre", "hito", "rol", "responsable", "inicio", "fin", "dependencia", "estado"],
        celdas: { inicio: (v) => `<span class="nowrap">${UI.esc(v)}</span>`, fin: (v) => `<span class="nowrap">${UI.esc(v)}</span>`,
            estado: (v) => UI.badge(v), rol: (v) => `<span class="rol rol-${UI.esc(v)}">${UI.esc(v)}</span>` },
    });

    main.insertAdjacentHTML("beforeend", `<h3>Cronograma</h3>${cronograma(d.tareas || [])}
        <h3>Tareas por rol</h3><div class="rejilla-3">${ROLES.map((r) => {
            const ts = d.tareas.filter((t) => t.rol === r);
            return `<div class="tarjeta"><strong class="rol rol-${r}">${r}</strong>
                <ul class="lista-compacta">${ts.map((t) => `<li>${UI.esc(t.id)} · ${UI.esc(t.nombre)} ${UI.badge(t.estado)}</li>`).join("")}</ul></div>`;
        }).join("")}</div>`);
};
