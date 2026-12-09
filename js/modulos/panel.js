// panel.js — Panel de resumen: todos los indicadores se calculan desde los datos.

const Calc = {
    // Avance: completada = 100 %, en curso = 50 %, pendiente = 0 %.
    avance(tareas) {
        if (!tareas.length) return 0;
        const pts = tareas.reduce((s, t) => s + (t.estado === "Completada" ? 1 : t.estado === "En curso" ? 0.5 : 0), 0);
        return Math.round((pts / tareas.length) * 100);
    },
    resumen() {
        const d = Store.data;
        const pruebas = d.pruebas || [];
        const controles = d.controles || [];
        return {
            avance: Calc.avance(d.tareas || []),
            tareasEstado: UI.contar(d.tareas || [], "estado"),
            tareasRol: UI.contar(d.tareas || [], "rol"),
            ctrlImpl: controles.filter((c) => c.estado === "Implementado").length,
            ctrlTotal: controles.length,
            ctrlCapa: UI.contar(controles, "capa"),
            aprobadas: pruebas.filter((p) => p.resultado === "Aprobada").length,
            fallidas: pruebas.filter((p) => p.resultado !== "Aprobada").length,
            riesgosNivel: UI.contar(d.riesgos || [], "nivel"),
            hallazgosTipo: UI.contar(d.hallazgos || [], "tipo"),
            evidencias: (d.bitacora || []).reduce((s, b) => s + (b.evidencias || []).length, 0)
                + (d.pruebas || []).reduce((s, p) => s + (p.evidencias || []).length, 0),
            requerimientos: UI.contar(d.requerimientos || [], "tipo"),
        };
    },
};

Vistas.panel = (main) => {
    const d = Store.data;
    const r = Calc.resumen();
    const nT = (d.tareas || []).length;
    const nR = (d.riesgos || []).length;
    const nH = (d.hallazgos || []).length;
    const nP = r.aprobadas + r.fallidas;

    main.insertAdjacentHTML("beforeend", `
        <p class="intro">${UI.esc(d.meta.proyecto || "")}</p>
        <div class="kpis">
            ${UI.kpi(r.avance + " %", "Avance del proyecto", `${r.tareasEstado["Completada"] || 0} de ${nT} tareas completadas`)}
            ${UI.kpi(`${r.ctrlImpl}/${r.ctrlTotal}`, "Controles NIST implementados")}
            ${UI.kpi(`${r.aprobadas}/${nP}`, "Pruebas aprobadas", r.fallidas ? `${r.fallidas} fallidas` : "0 fallidas")}
            ${UI.kpi(nR, "Riesgos residuales", Object.entries(r.riesgosNivel).map(([k, v]) => `${v} ${k.toLowerCase()}`).join(" · "))}
            ${UI.kpi(nH, "Hallazgos", (d.hallazgos || []).filter((h) => h.estado === "Corregido").length + " corregidos")}
            ${UI.kpi(r.evidencias, "Evidencias registradas", (d.bitacora || []).length + " entradas de bitácora")}
        </div>
        <div class="avance-global"><div class="avance-relleno" style="width:${r.avance}%"></div></div>

        <div class="rejilla-2">
            <div class="tarjeta"><strong>Tareas por estado</strong>
                ${["Completada", "En curso", "Pendiente"].map((e) => UI.barra(e, r.tareasEstado[e] || 0, nT,
                    e === "Completada" ? "ok" : e === "En curso" ? "medio" : "mal")).join("")}</div>
            <div class="tarjeta"><strong>Tareas por rol responsable</strong>
                ${["administración", "desarrollo", "auditoría"].map((e) => UI.barra(e, r.tareasRol[e] || 0, nT)).join("")}</div>
            <div class="tarjeta"><strong>Pruebas de validación</strong>
                ${UI.barra("Aprobadas", r.aprobadas, nP, "ok")}${UI.barra("Fallidas", r.fallidas, nP, "mal")}</div>
            <div class="tarjeta"><strong>Riesgos residuales por nivel</strong>
                ${["Alto", "Medio", "Bajo"].map((e) => UI.barra(e, r.riesgosNivel[e] || 0, nR,
                    e === "Alto" ? "mal" : e === "Medio" ? "medio" : "ok")).join("")}</div>
            <div class="tarjeta"><strong>Controles NIST por capa</strong>
                ${Object.entries(r.ctrlCapa).map(([k, v]) => UI.barra(k, v, r.ctrlTotal)).join("")}</div>
            <div class="tarjeta"><strong>Hallazgos por tipo</strong>
                ${Object.entries(r.hallazgosTipo).map(([k, v]) => UI.barra(k, v, nH,
                    k === "Falla" || k === "Riesgo" ? "mal" : k === "Desviación" ? "medio" : "ok")).join("")}</div>
        </div>

        <h3>Hitos</h3>
        <div class="hitos">${(d.hitos || []).map((h) => {
            const ts = (d.tareas || []).filter((t) => t.hito === h.id);
            const av = Calc.avance(ts);
            return `<div class="hito"><div class="hito-cab"><strong>${UI.esc(h.id)} · ${UI.esc(h.nombre)}</strong>
                <span>${UI.esc(h.fecha)}</span></div>
                <div class="barra"><div class="barra-relleno ${av === 100 ? "ok" : "medio"}" style="width:${av}%"></div></div>
                <small>${av} % · ${ts.length} tareas</small></div>`;
        }).join("")}</div>`);
};
