// cloud.js — Alternativas de proveedores, tabla comparativa y selección justificada.

const CRITERIOS = [
    ["servicio", "Servicio equivalente"], ["seguridad", "Seguridad"], ["disponibilidad", "Disponibilidad"],
    ["costo", "Costo mensual estimado (USD)"], ["detalleCosto", "Detalle del costo"], ["fuente", "Fuente"],
    ["beneficios", "Beneficios"], ["limitaciones", "Limitaciones"], ["riesgos", "Riesgos"],
];

function tablaComparativa(alts) {
    return `<div class="tabla-scroll"><table class="comparativa">
        <thead><tr><th>Criterio</th>${alts.map((a) => `<th>${UI.esc(a.proveedor)}${a.seleccionada ? " ✓" : ""}</th>`).join("")}</tr></thead>
        <tbody>${CRITERIOS.map(([k, l]) => `<tr><td><strong>${l}</strong></td>${alts.map((a) =>
            `<td class="${a.seleccionada ? "seleccionada" : ""}">${k === "costo" ? "USD " + Number(a.costo).toFixed(2) : UI.esc(a[k])}</td>`).join("")}</tr>`).join("")}
        </tbody></table></div>`;
}

Vistas.cloud = (main) => {
    const d = Store.data;
    const alts = d.alternativas;
    const max = Math.max(...alts.map((a) => Number(a.costo) || 0), 1);

    main.insertAdjacentHTML("beforeend", `<h3>Tabla comparativa</h3>${tablaComparativa(alts)}
        <div class="tarjeta"><strong>Costo mensual estimado</strong>
        ${alts.map((a) => UI.barra(a.proveedor, Number(a.costo).toFixed(2), max, a.seleccionada ? "ok" : "")).join("")}
        <small class="pendiente">Valores en USD, 730 horas al mes, obtenidos de la calculadora oficial de cada proveedor.</small></div>`);

    UI.tabla(main, {
        titulo: "Alternativas evaluadas", prefijo: "ALT", datos: () => alts,
        campos: [
            { k: "id", l: "ID" }, { k: "proveedor", l: "Proveedor" }, ...CRITERIOS.map(([k, l]) => ({
                k, l, t: k === "costo" ? "numero" : ["servicio", "detalleCosto", "fuente"].includes(k) ? "texto" : "area",
            })), { k: "seleccionada", l: "Seleccionada", t: "bool" },
        ],
        columnas: ["id", "proveedor", "servicio", "costo", "seleccionada"],
        celdas: { costo: (v) => "USD " + Number(v).toFixed(2), seleccionada: (v) => (v ? `<span class="badge ok">Sí</span>` : "No") },
    });

    const s = d.seleccion;
    const cab = document.createElement("div");
    cab.className = "bloque-cab";
    cab.innerHTML = `<h3>Selección: ${UI.esc(s.proveedor)} · ${UI.esc(s.zonaDisponibilidad)}</h3>
        <button class="secundario mini-btn">Editar</button>`;
    cab.querySelector("button").onclick = () => UI.formulario("Selección", [
        { k: "proveedor", l: "Proveedor seleccionado" }, { k: "zonaDisponibilidad", l: "Zona de disponibilidad" },
    ], s, (v) => { Object.assign(s, v); Store.save(); mostrar(); });
    main.appendChild(cab);
    UI.textoEditable(main, s, "justificacion", "Justificación contra los RF / RNF");
    UI.textoEditable(main, s, "zonaJustificacion", "Zona de disponibilidad justificada");
    UI.textoEditable(main, s, "gobiernoTI", "Coherencia con Gobierno TI");
};
