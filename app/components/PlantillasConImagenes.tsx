"use client";

import React, { useEffect, useState } from "react";

export interface ImagenPlantilla {
  id: string;
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
}

export interface TextoPlantilla {
  id: string;
  text: string;
  x: number;
  y: number;
  fontSize?: number;
  fill?: string;
  fontFamily?: string;
  rotation?: number;
  width?: number;
}

export interface PlantillaCompleta {
  id: string;
  nombre: string;
  fecha: string;
  fondo?: string;
  textos: TextoPlantilla[];
  figuras: unknown[];
  imagenes: ImagenPlantilla[];
}

const CLAVE_PLANTILLAS = "mini_canva_plantillas_completas_v1";

export function imagenArchivoABase64(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(String(lector.result || ""));
    lector.onerror = (err) => reject(err);
    lector.readAsDataURL(archivo);
  });
}

export async function imagenPegadaABase64(
  e: ClipboardEvent | React.ClipboardEvent
): Promise<string | null> {
  const items = e.clipboardData?.items;
  if (!items) return null;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.type.startsWith("image/")) {
      const archivo = item.getAsFile();
      if (archivo) {
        return await imagenArchivoABase64(archivo);
      }
    }
  }
  return null;
}

interface Props {
  obtenerDisenoActual: () => Omit<PlantillaCompleta, "id" | "fecha" | "nombre">;
  onSeleccionarPlantilla: (plantilla: PlantillaCompleta) => void;
}

export function GestorPlantillasPagina({
  obtenerDisenoActual,
  onSeleccionarPlantilla,
}: Props) {
  const [plantillas, setPlantillas] = useState<PlantillaCompleta[]>([]);
  const [nombre, setNombre] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    try {
      const guardadas = localStorage.getItem(CLAVE_PLANTILLAS);
      if (guardadas) {
        setPlantillas(JSON.parse(guardadas));
      }
    } catch (error) {
      console.error("No se pudieron cargar las plantillas:", error);
    }
  }, []);

  const guardarEnPagina = (lista: PlantillaCompleta[], mensaje = "") => {
    setPlantillas(lista);
    try {
      localStorage.setItem(CLAVE_PLANTILLAS, JSON.stringify(lista));
      if (mensaje) setAviso(mensaje);
    } catch (error) {
      console.error("Error al guardar en localStorage:", error);
      setAviso(
        "Las imágenes pesan mucho para el navegador; usa 'Guardar en PC (.json)' para respaldarlas."
      );
    }
  };

  const handleGuardarPlantilla = () => {
    const actual = obtenerDisenoActual();
    const nuevaPlantilla: PlantillaCompleta = {
      id: crypto.randomUUID(),
      nombre: nombre.trim() || `Plantilla ${plantillas.length + 1}`,
      fecha: new Date().toLocaleString("es-MX"),
      fondo: actual.fondo,
      textos: actual.textos || [],
      figuras: actual.figuras || [],
      imagenes: actual.imagenes || [],
    };

    const actualizada = [nuevaPlantilla, ...plantillas];
    guardarEnPagina(
      actualizada,
      `Plantilla "${nuevaPlantilla.nombre}" guardada con ${nuevaPlantilla.imagenes.length} imagen(es) y ${nuevaPlantilla.textos.length} texto(s).`
    );
    setNombre("");
  };

  const handleDescargarJson = (plantilla: PlantillaCompleta) => {
    const blob = new Blob([JSON.stringify(plantilla, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `${plantilla.nombre.replace(/\s+/g, "_").toLowerCase()}.json`;
    enlace.click();
    URL.revokeObjectURL(url);
  };

  const handleSubirJsonDesdePc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    try {
      const contenido = await archivo.text();
      const datos = JSON.parse(contenido) as PlantillaCompleta;
      const plantillaLista: PlantillaCompleta = {
        ...datos,
        id: crypto.randomUUID(),
        nombre: datos.nombre || archivo.name.replace(".json", ""),
        fecha: new Date().toLocaleString("es-MX"),
        textos: datos.textos || [],
        figuras: datos.figuras || [],
        imagenes: datos.imagenes || [],
      };
      guardarEnPagina(
        [plantillaLista, ...plantillas],
        `Plantilla "${plantillaLista.nombre}" cargada desde tu PC.`
      );
      onSeleccionarPlantilla(plantillaLista);
    } catch (error) {
      console.error("Error al leer archivo JSON:", error);
      setAviso("Ese archivo .json no tiene un formato válido de plantilla.");
    }
    e.target.value = "";
  };

  const handleEliminar = (id: string) => {
    const filtradas = plantillas.filter((p) => p.id !== id);
    guardarEnPagina(filtradas, "Plantilla eliminada.");
  };

  return (
    <div className="p-3 rounded-lg border border-slate-700 bg-slate-900 text-white space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-sm font-semibold">
          Plantillas en la página (textos + imágenes + estilos)
        </h3>
        <label className="px-2.5 py-1 text-xs rounded bg-slate-700 hover:bg-slate-600 cursor-pointer">
          Cargar .json de PC
          <input
            type="file"
            accept=".json,application/json"
            onChange={handleSubirJsonDesdePc}
            className="hidden"
          />
        </label>
      </div>

      <div className="flex gap-2 flex-wrap">
        <input
          type="text"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Nombre de tu plantilla (ej. Competencia 3)"
          className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs rounded bg-slate-800 border border-slate-600 text-white"
        />
        <button
          type="button"
          onClick={handleGuardarPlantilla}
          className="px-3 py-1.5 text-xs rounded bg-pink-600 hover:bg-pink-500 font-medium"
        >
          Guardar plantilla aquí
        </button>
      </div>

      {aviso && <p className="text-xs text-emerald-300">{aviso}</p>}

      {plantillas.length === 0 ? (
        <p className="text-xs text-slate-400">
          Todavía no hay plantillas guardadas en esta página. Pon tus textos e imágenes en el lienzo y haz clic en &ldquo;Guardar plantilla aquí&rdquo;.
        </p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {plantillas.map((plantilla) => (
            <div
              key={plantilla.id}
              className="flex items-center justify-between gap-2 p-2.5 rounded bg-slate-800 border border-slate-700 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold truncate">{plantilla.nombre}</div>
                <div className="text-[11px] text-slate-400">
                  {plantilla.fecha} · {plantilla.imagenes.length} imagen(es) ·{" "}
                  {plantilla.textos.length} texto(s)
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onSeleccionarPlantilla(plantilla)}
                  className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 font-medium"
                >
                  Seleccionar
                </button>
                <button
                  type="button"
                  onClick={() => handleDescargarJson(plantilla)}
                  className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-600"
                >
                  PC (.json)
                </button>
                <button
                  type="button"
                  onClick={() => handleEliminar(plantilla.id)}
                  className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-600"
                >
                  X
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
