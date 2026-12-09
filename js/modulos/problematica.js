// problematica.js — Contexto, actores, procesos, necesidades, características,
// dependencias, limitaciones y requerimientos RF / RNF.

const TIPOS_REQ = ["Funcional", "Seguridad", "Disponibilidad", "Rendimiento"];

Vistas.problematica = (main) => {
    const p = Store.data.problematica;
    UI.textoEditable(main, p, "contexto", "Contexto");

    UI.tabla(main, {
        titulo: "Actores", datos: () => p.actores,
        campos: [{ k: "nombre", l: "Actor" }, { k: "rol", l: "Rol en el proceso", t: "area" }, { k: "impacto", l: "Impacto en la seguridad", t: "area" }],
    });
    UI.tabla(main, {
        titulo: "Procesos afectados", datos: () => p.procesos,
        campos: [{ k: "nombre", l: "Proceso" }, { k: "impacto", l: "Impacto", t: "area" }],
    });

    // Las necesidades son una lista de textos: se editan una por línea.
    const nec = document.createElement("div");
    nec.className = "tarjeta";
    nec.innerHTML = `<div class="tarjeta-cab"><strong>Necesidades críticas</strong>
        <button class="secundario mini-btn">Editar</button></div>
        <ul>${p.necesidades.map((n) => `<li>${UI.esc(n)}</li>`).join("")}</ul>`;
    nec.querySelector("button").onclick = () =>
        UI.formulario("Necesidades críticas (una por línea)", [{ k: "t", l: "Necesidades", t: "area" }],
            { t: p.necesidades.join("\n") }, (v) => {
                p.necesidades = v.t.split("\n").map((s) => s.trim()).filter(Boolean);
                Store.save();
                mostrar();
            });
    main.appendChild(nec);

    UI.tabla(main, {
        titulo: "Características clave del problema", datos: () => p.caracteristicas,
        campos: [{ k: "nombre", l: "Característica" }, { k: "descripcion", l: "Descripción", t: "area" }, { k: "diseno", l: "Cómo influye en el diseño", t: "area" }],
    });
    UI.tabla(main, {
        titulo: "Dependencias", datos: () => p.dependencias,
        campos: [{ k: "nombre", l: "Dependencia" }, { k: "impacto", l: "Impacto en la arquitectura", t: "area" }],
    });
    UI.tabla(main, {
        titulo: "Limitaciones", datos: () => p.limitaciones,
        campos: [{ k: "nombre", l: "Limitación" }, { k: "impacto", l: "Impacto y compensación", t: "area" }],
    });

    const req = Store.data.requerimientos;
    const camposReq = [
        { k: "id", l: "ID" }, { k: "tipo", l: "Tipo", t: "select", op: TIPOS_REQ },
        { k: "descripcion", l: "Requerimiento", t: "area" },
        { k: "controles", l: "Controles NIST", t: "lista" },
        { k: "prioridad", l: "Prioridad", t: "select", op: ["Alta", "Media", "Baja"] },
    ];
    UI.tabla(main, {
        titulo: "Requerimientos funcionales (RF)", prefijo: "RF", datos: () => req, filtro: (r) => r.tipo === "Funcional",
        campos: camposReq, celdas: { prioridad: (v) => UI.badge(v) },
    });
    UI.tabla(main, {
        titulo: "Requerimientos no funcionales (RNF): seguridad, disponibilidad y rendimiento", prefijo: "RNF",
        datos: () => req, filtro: (r) => r.tipo !== "Funcional",
        campos: camposReq, celdas: { prioridad: (v) => UI.badge(v) },
    });
};
