// app.js — navegación entre módulos y acciones globales.

const MODULOS = [
    { id: "panel", titulo: "Panel de resumen" },
    { id: "planificacion", titulo: "Gestión y planificación" },
    { id: "problematica", titulo: "Problemática y requerimientos" },
    { id: "cloud", titulo: "Análisis cloud y multicloud" },
    { id: "nist", titulo: "Controles NIST" },
    { id: "bitacora", titulo: "Bitácora de implementación" },
    { id: "validacion", titulo: "Validación y cierre" },
    { id: "documento", titulo: "Documento PDF" },
];

// Cada módulo se registra aquí con una función render(contenedor).
const Vistas = {};

function renderNav() {
    const nav = document.getElementById("nav");
    nav.innerHTML = MODULOS.map(
        (m) => `<a href="#${m.id}" data-id="${m.id}">${m.titulo}</a>`
    ).join("");
}

function mostrar() {
    const id = location.hash.replace("#", "") || "panel";
    const modulo = MODULOS.find((m) => m.id === id) || MODULOS[0];
    document.querySelectorAll("#nav a").forEach((a) =>
        a.classList.toggle("activo", a.dataset.id === modulo.id)
    );
    const main = document.getElementById("contenido");
    main.innerHTML = `<h2>${modulo.titulo}</h2>`;
    if (Vistas[modulo.id]) {
        Vistas[modulo.id](main);
    } else {
        main.insertAdjacentHTML("beforeend", `<p class="pendiente">Módulo en desarrollo.</p>`);
    }
}

function initAcciones() {
    document.getElementById("btn-exportar").onclick = () => Store.exportJSON();

    const input = document.getElementById("input-importar");
    document.getElementById("btn-importar").onclick = () => input.click();
    input.onchange = async () => {
        if (!input.files[0]) return;
        try {
            await Store.importJSON(input.files[0]);
            mostrar();
            actualizarCabecera();
            alert("Proyecto restaurado correctamente.");
        } catch (e) {
            alert("Error al importar: " + e.message);
        }
        input.value = "";
    };

    document.getElementById("btn-reset").onclick = async () => {
        if (confirm("¿Descartar los cambios del navegador y cargar el JSON del repositorio?")) {
            await Store.reset();
            mostrar();
            actualizarCabecera();
        }
    };
}

function actualizarCabecera() {
    const m = Store.data.meta;
    const fecha = m.actualizado
        ? new Date(m.actualizado).toLocaleString("es-CL")
        : "sin cambios";
    document.getElementById("estudiante").textContent =
        `${m.estudiante} · N° ${m.numeroLista} · Datos: ${Store.origen} (${fecha})`;
}

async function init() {
    try {
        await Store.load();
    } catch (e) {
        document.getElementById("contenido").innerHTML =
            `<p class="error">${e.message}. Abre el sitio con un servidor local (ver README).</p>`;
        return;
    }
    actualizarCabecera();
    renderNav();
    initAcciones();
    window.addEventListener("hashchange", mostrar);
    mostrar();
}

document.addEventListener("DOMContentLoaded", init);