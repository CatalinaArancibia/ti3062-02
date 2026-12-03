// store.js — fuente única de datos del sistema.
// Todo lo que muestra la interfaz y el PDF sale de este objeto.

const STORAGE_KEY = "ti3062-02-proyecto";
const DATA_URL = "data/proyecto-02.json";

const Store = {
    data: null,

    // Carga: primero localStorage; si no hay nada, el JSON del repositorio.
    async load() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                this.data = JSON.parse(saved);
                return this.data;
            }
        } catch (e) {
            console.warn("No se pudo leer localStorage:", e);
        }
        const res = await fetch(DATA_URL, { cache: "no-store" });
        if (!res.ok) throw new Error("No se pudo cargar " + DATA_URL);
        this.data = await res.json();
        this.save();
        return this.data;
    },

    save() {
        this.data.meta.actualizado = new Date().toISOString();
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        } catch (e) {
            console.error("No se pudo guardar en localStorage:", e);
            alert("No se pudo guardar. Revisa el tamaño de las evidencias.");
        }
    },

    // Exporta el proyecto completo como proyecto-02.json
    exportJSON() {
        const blob = new Blob([JSON.stringify(this.data, null, 2)], {
            type: "application/json",
        });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "proyecto-02.json";
        a.click();
        URL.revokeObjectURL(a.href);
    },

    // Importa un JSON y reemplaza el proyecto completo
    importJSON(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const obj = JSON.parse(reader.result);
                    if (!obj.meta || !Array.isArray(obj.tareas)) {
                        throw new Error("El archivo no tiene la estructura del proyecto.");
                    }
                    this.data = obj;
                    this.save();
                    resolve(obj);
                } catch (e) {
                    reject(e);
                }
            };
            reader.onerror = () => reject(reader.error);
            reader.readAsText(file);
        });
    },

    // Vuelve al JSON del repositorio (descarta lo guardado en el navegador)
    async reset() {
        localStorage.removeItem(STORAGE_KEY);
        return this.load();
    },

    // Genera IDs correlativos: nextId("RF", lista) -> "RF-01", "RF-02"...
    nextId(prefix, list) {
        const nums = list
            .map((x) => x.id)
            .filter((id) => id && id.startsWith(prefix + "-"))
            .map((id) => parseInt(id.split("-")[1], 10) || 0);
        const n = (nums.length ? Math.max(...nums) : 0) + 1;
        return `${prefix}-${String(n).padStart(2, "0")}`;
    },
};