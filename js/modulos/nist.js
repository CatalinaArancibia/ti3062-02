// nist.js — Componentes con control de acceso, controles NIST SP 800-53 Rev. 5 e integración por capas.

const CAPAS = ["Identidad", "Red", "Aplicación", "Proveedor"];

Vistas.nist = (main) => {
    const d = Store.data;

    UI.tabla(main, {
        titulo: "Componentes con control de acceso", datos: () => d.componentes,
        campos: [
            { k: "nombre", l: "Componente" }, { k: "tipo", l: "Capa", t: "select", op: CAPAS },
            { k: "control", l: "Control de acceso aplicado", t: "area" }, { k: "rol", l: "Rol protector", t: "area" },
        ],
    });

    UI.tabla(main, {
        titulo: "Controles NIST SP 800-53 Rev. 5", datos: () => d.controles,
        campos: [
            { k: "codigo", l: "Código" }, { k: "nombre", l: "Control" },
            { k: "capa", l: "Capa", t: "select", op: CAPAS },
            { k: "riesgo", l: "Riesgo mitigado", t: "area" }, { k: "punto", l: "Punto de aplicación", t: "area" },
            { k: "requerimientos", l: "Requerimientos asociados", t: "lista" },
            { k: "evidencias", l: "Evidencias", t: "lista" },
            { k: "estado", l: "Estado", t: "select", op: ["Implementado", "Parcial", "No implementado"] },
        ],
        columnas: ["codigo", "nombre", "capa", "riesgo", "punto", "requerimientos", "evidencias", "estado"],
        celdas: { codigo: (v) => `<strong>${UI.esc(v)}</strong>`, evidencias: (v) => UI.refs(v), estado: (v) => UI.badge(v) },
    });

    // Integración por capas: qué controles actúan en cada capa y cuál es su rol técnico.
    const rolCapa = {
        Identidad: "Quién accede y con qué privilegios: cuentas nominativas, MFA, mínimo privilegio, separación de funciones y auditoría.",
        Red: "Por dónde se puede llegar: VPC, subred privada sin ruta a Internet, Security Groups y firewall de host.",
        Aplicación: "Qué puede hacer cada usuario en la app: roles, validación de entradas, sesiones seguras y HTTPS.",
        Proveedor: "Qué se apoya en la nube y en el SO: configuración segura, cifrado en reposo, respaldos y snapshots.",
    };
    main.insertAdjacentHTML("beforeend", `<h3>Integración por capas</h3><div class="rejilla-2">${CAPAS.map((c) => {
        const cs = d.controles.filter((x) => x.capa === c);
        return `<div class="tarjeta capa"><strong>${c} <span class="contador">${cs.length}</span></strong>
            <p class="texto-suave">${rolCapa[c]}</p>
            <div class="chips">${cs.map((x) => `<span class="chip" title="${UI.esc(x.nombre)}">${UI.esc(x.codigo)}</span>`).join("")}</div></div>`;
    }).join("")}</div>`);

    // Trazabilidad requerimiento -> controles.
    main.insertAdjacentHTML("beforeend", `<h3>Trazabilidad requerimientos → controles</h3>
        <div class="tabla-scroll"><table><thead><tr><th>Requerimiento</th><th>Controles que lo cubren</th></tr></thead><tbody>
        ${d.requerimientos.map((r) => {
            const cs = d.controles.filter((c) => (c.requerimientos || []).includes(r.id)).map((c) => c.codigo);
            return `<tr><td><strong>${UI.esc(r.id)}</strong> ${UI.esc(r.descripcion)}</td>
                <td>${cs.length ? cs.map((c) => `<span class="chip">${UI.esc(c)}</span>`).join(" ") : UI.badge("Pendiente")}</td></tr>`;
        }).join("")}</tbody></table></div>`);
};
