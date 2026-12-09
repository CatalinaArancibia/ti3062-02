// bitacora.js — Registro por fecha de cada configuración, con rol responsable, tarea, control NIST y evidencia.

const filtroBitacora = { tarea: "", rol: "", texto: "" };

Vistas.bitacora = (main) => {
    const d = Store.data;
    const lista = d.bitacora;
    const tareas = [...new Set(lista.map((b) => b.tarea))].sort();
    const visibles = lista.filter((b) =>
        (!filtroBitacora.tarea || b.tarea === filtroBitacora.tarea) &&
        (!filtroBitacora.rol || b.rol === filtroBitacora.rol) &&
        (!filtroBitacora.texto || JSON.stringify(b).toLowerCase().includes(filtroBitacora.texto.toLowerCase())));

    const barra = document.createElement("div");
    barra.className = "filtros";
    barra.innerHTML = `
        <select data-f="tarea"><option value="">Todas las tareas</option>${tareas.map((t) => {
            const n = (d.tareas.find((x) => x.id === t) || {}).nombre || "";
            return `<option value="${t}" ${filtroBitacora.tarea === t ? "selected" : ""}>${t} · ${UI.esc(n)}</option>`;
        }).join("")}</select>
        <select data-f="rol"><option value="">Todos los roles</option>${ROLES.map((r) =>
            `<option ${filtroBitacora.rol === r ? "selected" : ""}>${r}</option>`).join("")}</select>
        <input data-f="texto" placeholder="Buscar (comando, control, palabra…)" value="${UI.esc(filtroBitacora.texto)}">
        <span class="contador">${visibles.length} de ${lista.length}</span>
        <button class="primario mini-btn" data-nuevo>+ Agregar entrada</button>`;
    barra.querySelectorAll("[data-f]").forEach((el) => {
        el.addEventListener(el.tagName === "INPUT" ? "change" : "input", () => {
            filtroBitacora[el.dataset.f] = el.value;
            mostrar();
        });
    });
    main.appendChild(barra);

    const campos = [
        { k: "id", l: "ID (E##)" }, { k: "fecha", l: "Fecha", t: "fecha" },
        { k: "rol", l: "Rol responsable", t: "select", op: ROLES },
        { k: "tarea", l: "Tarea", t: "select", op: d.tareas.map((t) => t.id) },
        { k: "nist", l: "Controles NIST", t: "lista" },
        { k: "titulo", l: "Título" }, { k: "descripcion", l: "Descripción / justificación", t: "area" },
        { k: "comando", l: "Comando, archivo o ruta en la consola", t: "area" },
        { k: "evidencias", l: "Evidencias (rutas evidencias/…png)", t: "lista" },
    ];
    barra.querySelector("[data-nuevo]").onclick = () => {
        const max = Math.max(0, ...lista.map((b) => parseInt(String(b.id).replace(/\D/g, ""), 10) || 0));
        const nuevo = { id: "E" + (max + 1), fecha: new Date().toISOString().slice(0, 10),
            rol: "administración", tarea: d.tareas[0].id, nist: [], titulo: "", descripcion: "", comando: "", evidencias: [] };
        UI.formulario("Nueva entrada de bitácora", campos, nuevo, (v) => {
            lista.push(Object.assign(nuevo, v));
            Store.save();
            mostrar();
        });
    };

    const cont = document.createElement("div");
    cont.className = "bitacora";
    cont.innerHTML = visibles.map((b) => `
        <article class="entrada" data-i="${lista.indexOf(b)}">
            <div class="entrada-cab">
                <strong>${UI.esc(b.id)}</strong> <span>${UI.esc(b.fecha)}</span>
                <span class="rol rol-${UI.esc(b.rol)}">${UI.esc(b.rol)}</span> <span class="chip">${UI.esc(b.tarea)}</span>
                ${(b.nist || []).map((n) => `<span class="chip">${UI.esc(n)}</span>`).join("")}
                <span class="entrada-acciones"><button class="secundario mini-btn" data-editar>Editar</button>
                <button class="peligro mini-btn" data-borrar>✕</button></span>
            </div>
            <div class="entrada-cuerpo">
                <div><h4>${UI.esc(b.titulo)}</h4><p>${UI.esc(b.descripcion)}</p>
                ${b.comando ? `<code>${UI.esc(b.comando)}</code>` : ""}</div>
                <div class="entrada-imgs">${(b.evidencias || []).map((e) => UI.miniatura(e, b.titulo)).join("")}</div>
            </div>
        </article>`).join("") || `<p class="pendiente">No hay entradas con ese filtro.</p>`;
    cont.addEventListener("click", (ev) => {
        const art = ev.target.closest(".entrada");
        if (!art) return;
        const i = Number(art.dataset.i);
        if (ev.target.closest("[data-editar]")) {
            UI.formulario(`Editar ${lista[i].id}`, campos, lista[i], (v) => { Object.assign(lista[i], v); Store.save(); mostrar(); });
        } else if (ev.target.closest("[data-borrar]") && confirm(`¿Eliminar ${lista[i].id}?`)) {
            lista.splice(i, 1);
            Store.save();
            mostrar();
        }
    });
    main.appendChild(cont);
};
