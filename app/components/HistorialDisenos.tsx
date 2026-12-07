"use client";

import React, { useEffect, useState } from "react";

export interface ElementoImagenHistorial {
  id: string;
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
}

export interface EntradaHistorial {
  miniatura?: string;
  id: string;
  titulo: string;
  fecha: string;
  fondo?: string;
  textos: unknown[];
  figuras: unknown[];
  imagenes: ElementoImagenHistorial[];
}

const CLAVE_HISTORIAL = "mini_canva_historial_completo_v1";

// Convierte archivo local a Base64 de forma confiable
export function archivoLocalABase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Intenta convertir una URL de imagen a Base64; si el sitio bloquea CORS, conserva la URL original
export function urlImagenABase64Seguro(url: string): Promise<string> {
  return new Promise((resolve) => {
    if (!url || url.startsWith("data:")) {
      resolve(url);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width || 300;
        canvas.height = img.naturalHeight || img.height || 300;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(url);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL("image/png");
        resolve(dataUrl);
      } catch {
        // Si el servidor externo bloquea canvas por CORS, regresamos la URL original
        resolve(url);
      }
    };
    img.onerror = () => resolve(url);
    img.src = url;
  });
}

interface HistorialProps {
  obtenerEstadoCompleto: () => Omit<EntradaHistorial, "id" | "fecha" | "titulo" | "miniatura">;
  obtenerMiniatura?: () => string | undefined;
  onRestaurarEntrada: (entrada: EntradaHistorial) => void;
  senalAutoGuardado?: number; // Incrementa este número cuando cambie algo para guardar en historial
}

export function HistorialDisenos({
  obtenerEstadoCompleto,
  obtenerMiniatura,
  onRestaurarEntrada,
  senalAutoGuardado = 0,
}: HistorialProps) {
  const [historial, setHistorial] = useState<EntradaHistorial[]>([]);
  const [nombreEntrada, setNombreEntrada] = useState("");
  const [estadoAviso, setEstadoAviso] = useState("");

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE_HISTORIAL);
      if (guardado) {
        setHistorial(JSON.parse(guardado));
      }
    } catch (err) {
      console.error("Error cargando historial:", err);
    }
  }, []);

  const persistirHistorial = (lista: EntradaHistorial[], avisoTexto = "") => {
    setHistorial(lista);
    try {
      localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(lista));
      if (avisoTexto) setEstadoAviso(avisoTexto);
    } catch {
      // Si localStorage se llena por peso de imágenes, guardamos las últimas 8 entradas
      try {
        const recortada = lista.slice(0, 8);
        setHistorial(recortada);
        localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(recortada));
        setEstadoAviso(
          "Se alcanzó el límite del navegador; se conservaron las entradas más recientes."
        );
      } catch {
        setEstadoAviso(
          "No se pudo guardar más en el navegador por el tamaño de las imágenes."
        );
      }
    }
  };

  const registrarEnHistorial = async (tituloPersonalizado?: string) => {
    const estado = obtenerEstadoCompleto();

    // Procesa cada imagen para que conserve su src (Base64 o URL)
    const imagenesProcesadas: ElementoImagenHistorial[] = await Promise.all(
      (estado.imagenes || []).map(async (img) => ({
        ...img,
        src: await urlImagenABase64Seguro(img.src),
      }))
    );

    let miniatura: string | undefined;
    try {
      miniatura = obtenerMiniatura?.();
    } catch {
      miniatura = undefined;
    }

    const nuevaEntrada: EntradaHistorial = {
      miniatura,
      id: crypto.randomUUID(),
      titulo:
        (tituloPersonalizado ?? nombreEntrada).trim() ||
        `Versión ${historial.length + 1}`,
      fecha: new Date().toLocaleString("es-MX"),
      fondo: estado.fondo,
      textos: estado.textos || [],
      figuras: estado.figuras || [],
      imagenes: imagenesProcesadas,
    };

    const nuevaLista = [nuevaEntrada, ...historial].slice(0, 25);
    persistirHistorial(
      nuevaLista,
      `Guardado en historial: "${nuevaEntrada.titulo}" (${imagenesProcesadas.length} imagen(es), ${(estado.textos || []).length} texto(s)).`
    );
    if (!tituloPersonalizado) setNombreEntrada("");
  };

  useEffect(() => {
    if (senalAutoGuardado > 0) {
      void registrarEnHistorial(`Auto-guardado #${senalAutoGuardado}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [senalAutoGuardado]);

  const borrarEntrada = (id: string) => {
    const filtrada = historial.filter((item) => item.id !== id);
    persistirHistorial(filtrada, "Entrada eliminada del historial.");
  };

  const limpiarHistorial = () => {
    persistirHistorial([], "Historial limpiado.");
  };

  return (
    <div className="p-3 rounded-lg border border-slate-700 bg-slate-900 text-white space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-sm font-semibold">
          Historial de lo hecho en la página (todo incluido)
        </h3>
        {historial.length > 0 && (
          <button
            type="button"
            onClick={limpiarHistorial}
            className="px-2 py-1 text-[11px] rounded bg-slate-700 hover:bg-slate-600"
          >
            Limpiar historial
          </button>
        )}
      </div>

      <div className="flex gap-2 flex-wrap">
        <input
          type="text"
          value={nombreEntrada}
          onChange={(e) => setNombreEntrada(e.target.value)}
          placeholder="Etiqueta para este avance (ej. Cartel con imágenes)"
          className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs rounded bg-slate-800 border border-slate-600 text-white"
        />
        <button
          type="button"
          onClick={() => void registrarEnHistorial()}
          className="px-3 py-1.5 text-xs rounded bg-pink-600 hover:bg-pink-500 font-medium"
        >
          Guardar en historial
        </button>
      </div>

      {estadoAviso && <p className="text-xs text-emerald-300">{estadoAviso}</p>}

      {historial.length === 0 ? (
        <p className="text-xs text-slate-400">
          Aún no hay registros en el historial. Agrega tus textos, figuras o imágenes y pulsa “Guardar en historial”.
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[28rem] overflow-y-auto pr-1">
          {historial.map((item) => (
            <div
              key={item.id}
              className="group rounded-lg bg-slate-800 border border-slate-700 hover:border-pink-400 overflow-hidden flex flex-col justify-between text-xs transition"
            >
              <div
                onClick={() => onRestaurarEntrada(item)}
                className="cursor-pointer bg-slate-950 aspect-[3/4] w-full flex items-center justify-center overflow-hidden"
                title="Clic para cargar todo este diseño en el lienzo"
              >
                {item.miniatura ? (
                  <img
                    src={item.miniatura}
                    alt={item.titulo}
                    className="w-full h-full object-contain group-hover:scale-[1.02] transition"
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center p-2 text-center text-[11px] text-slate-300"
                    style={{ backgroundColor: item.fondo || "#1e293b" }}
                  >
                    <span>Sin vista previa</span>
                  </div>
                )}
              </div>

              <div className="p-2 flex flex-col gap-2">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{item.titulo}</div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {item.fecha} · {item.imagenes.length} img · {item.textos.length} txt · {item.figuras.length} fig
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => onRestaurarEntrada(item)}
                    className="flex-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 font-medium text-[11px]"
                  >
                    Cargar todo
                  </button>
                  <button
                    type="button"
                    onClick={() => borrarEntrada(item.id)}
                    className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-600 text-[11px]"
                  >
                    X
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
