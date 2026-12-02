"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";

type LocalId = "Ciudad Vieja" | "Centro";
type VistaLocal = "Ambas" | LocalId;
type TipoMov =
  | "ingreso"
  | "salida"
  | "transferencia"
  | "actualizacion"
  | "baja";

interface Articulo {
  id: string;
  nombre: string;
  stockCiudadVieja: number;
  stockCentro: number;
  stockMinimo: number;
  fechaActualizacionIso?: string;
}

interface Movimiento {
  id: string;
  fechaIso: string;
  tipo: TipoMov;
  articuloId: string;
  articuloNombre: string;
  sucursal: string;
  responsable: string;
  cantidad: number;
  detalle: string;
}

type OperacionActiva =
  | { tipo: "ingreso"; articulo: Articulo }
  | { tipo: "salida"; articulo: Articulo }
  | { tipo: "transferencia"; articulo: Articulo }
  | null;

const KEY_ARTICULOS = "inv_bases_articulos_v1";
const KEY_MOVIMIENTOS = "inv_bases_movimientos_v1";

function enteroNoNegativo(val: unknown): number | null {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.floor(n);
}

function enteroPositivo(val: unknown): number | null {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n);
}

function formatearFechaHoraUY(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("es-UY", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

function escaparCsv(valor: unknown): string {
  const texto = String(valor ?? "");
  const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
  return `"${seguro.replace(/"/g, '""')}"`;
}

function migrarArticulos(raw: unknown): Articulo[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const obj = (item && typeof item === "object" ? item : {}) as Record<
      string,
      unknown
    >;
    return {
      id: typeof obj.id === "string" && obj.id ? obj.id : crypto.randomUUID(),
      nombre:
        typeof obj.nombre === "string" && obj.nombre.trim()
          ? obj.nombre.trim()
          : "Artículo sin nombre",
      stockCiudadVieja: enteroNoNegativo(obj.stockCiudadVieja) ?? 0,
      stockCentro: enteroNoNegativo(obj.stockCentro) ?? 0,
      stockMinimo: enteroNoNegativo(obj.stockMinimo) ?? 3,
      fechaActualizacionIso:
        typeof obj.fechaActualizacionIso === "string" &&
        !Number.isNaN(new Date(obj.fechaActualizacionIso).getTime())
          ? new Date(obj.fechaActualizacionIso).toISOString()
          : undefined,
    };
  });
}

export default function HomePage() {
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [hidratado, setHidratado] = useState(false);

  const [responsable, setResponsable] = useState("Lucía");
  const [vistaLocal, setVistaLocal] = useState<VistaLocal>("Ambas");

  // Alta por sucursal individual (no de a dos)
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [sucursalAlta, setSucursalAlta] = useState<LocalId>("Ciudad Vieja");
  const [cantidadAlta, setCantidadAlta] = useState("0");

  // Operación rápida por fila
  const [operacionActiva, setOperacionActiva] = useState<OperacionActiva>(null);
  const [localOperacion, setLocalOperacion] = useState<LocalId>("Ciudad Vieja");
  const [cantidadOperacion, setCantidadOperacion] = useState("1");
  const inputCantidadRef = useRef<HTMLInputElement | null>(null);
  const [actualizacionActiva, setActualizacionActiva] =
    useState<Articulo | null>(null);
  const [localActualizacion, setLocalActualizacion] =
    useState<LocalId>("Ciudad Vieja");
  const [cantidadActualizacion, setCantidadActualizacion] = useState("");

  // Filtros
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<string>("todos");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    try {
      const rawArt = localStorage.getItem(KEY_ARTICULOS);
      setArticulos(migrarArticulos(rawArt ? JSON.parse(rawArt) : null));
      setMovimientos([]);
    } catch {
      setArticulos([]);
      setMovimientos([]);
    } finally {
      setHidratado(true);
    }
  }, []);

  useEffect(() => {
    if (!hidratado) return;
    localStorage.setItem(KEY_ARTICULOS, JSON.stringify(articulos));
  }, [articulos, hidratado]);

  useEffect(() => {
    if (!hidratado) return;
    localStorage.setItem(KEY_MOVIMIENTOS, JSON.stringify(movimientos));
  }, [movimientos, hidratado]);

  useEffect(() => {
    if (vistaLocal === "Ciudad Vieja" || vistaLocal === "Centro") {
      setSucursalAlta(vistaLocal);
    }
  }, [vistaLocal]);

  useEffect(() => {
    if (!operacionActiva) return;
    inputCantidadRef.current?.focus();
    inputCantidadRef.current?.select();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOperacionActiva(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [operacionActiva]);

  useEffect(() => {
    if (!actualizacionActiva) return;
    inputCantidadRef.current?.focus();
    inputCantidadRef.current?.select();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setActualizacionActiva(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [actualizacionActiva]);

  function obtenerResponsable(): string {
    return responsable.trim() || "Sin especificar";
  }

  function registrarMovimiento(entry: Omit<Movimiento, "id" | "fechaIso">) {
    registrarMovimientoConFecha(entry, new Date().toISOString());
  }

  function registrarMovimientoConFecha(
    entry: Omit<Movimiento, "id" | "fechaIso">,
    fechaIso: string
  ) {
    const nuevo: Movimiento = {
      ...entry,
      id: crypto.randomUUID(),
      fechaIso,
    };
    setMovimientos((prev) => [nuevo, ...prev]);
  }

  function handleAgregarArticulo(e: React.FormEvent) {
    e.preventDefault();
    const nombre = nombreNuevo.trim();
    const cant = enteroNoNegativo(cantidadAlta);

    if (!nombre || cant === null) {
      setAviso("Ingresá el nombre del artículo y una cantidad entera >= 0.");
      return;
    }

    const sucursalDestino: LocalId =
      vistaLocal === "Ambas" ? sucursalAlta : vistaLocal;
    const autor = obtenerResponsable();
    const fechaIso = new Date().toISOString();

    const existente = articulos.find(
      (a) => a.nombre.toLowerCase() === nombre.toLowerCase()
    );

    if (existente) {
      const anterior =
        sucursalDestino === "Ciudad Vieja"
          ? existente.stockCiudadVieja
          : existente.stockCentro;
      const siguiente = anterior + cant;

      setArticulos((prev) =>
        prev.map((a) => {
          if (a.id !== existente.id) return a;
          return sucursalDestino === "Ciudad Vieja"
            ? {
                ...a,
                stockCiudadVieja: siguiente,
                fechaActualizacionIso: fechaIso,
              }
            : { ...a, stockCentro: siguiente, fechaActualizacionIso: fechaIso };
        })
      );

      registrarMovimientoConFecha({
        tipo: "ingreso",
        articuloId: existente.id,
        articuloNombre: existente.nombre,
        sucursal: sucursalDestino,
        responsable: autor,
        cantidad: cant,
        detalle: `Carga en ${sucursalDestino}: +${cant} (${anterior} → ${siguiente})`,
      }, fechaIso);
      setAviso(
        `Se sumaron +${cant} de "${existente.nombre}" en ${sucursalDestino}.`
      );
    } else {
      const creado: Articulo = {
        id: crypto.randomUUID(),
        nombre,
        stockCiudadVieja: sucursalDestino === "Ciudad Vieja" ? cant : 0,
        stockCentro: sucursalDestino === "Centro" ? cant : 0,
        stockMinimo: 3,
        fechaActualizacionIso: fechaIso,
      };

      setArticulos((prev) => [creado, ...prev]);
      registrarMovimientoConFecha({
        tipo: "ingreso",
        articuloId: creado.id,
        articuloNombre: creado.nombre,
        sucursal: sucursalDestino,
        responsable: autor,
        cantidad: cant,
        detalle: `Alta inicial en ${sucursalDestino} (${cant} u.)`,
      }, fechaIso);
      setAviso(
        `Se agregó "${creado.nombre}" con ${cant} unidad(es) en ${sucursalDestino}.`
      );
    }

    setNombreNuevo("");
    setCantidadAlta("0");
  }

  function abrirOperacion(
    tipo: "ingreso" | "salida" | "transferencia",
    articulo: Articulo
  ) {
    setOperacionActiva({ tipo, articulo });
    setCantidadOperacion("1");
    setLocalOperacion(vistaLocal === "Centro" ? "Centro" : "Ciudad Vieja");
    setAviso("");
  }

  function abrirActualizacion(articulo: Articulo) {
    const sucursal: LocalId =
      vistaLocal === "Centro" ? "Centro" : "Ciudad Vieja";
    setActualizacionActiva(articulo);
    setLocalActualizacion(sucursal);
    setCantidadActualizacion(
      String(
        sucursal === "Ciudad Vieja"
          ? articulo.stockCiudadVieja
          : articulo.stockCentro
      )
    );
    setAviso("");
  }

  function confirmarActualizacion(e: React.FormEvent) {
    e.preventDefault();
    if (!actualizacionActiva) return;

    const cantidad = enteroNoNegativo(cantidadActualizacion);
    if (cantidad === null) {
      setAviso("Ingresá una cantidad entera mayor o igual a 0.");
      return;
    }

    const campo =
      localActualizacion === "Ciudad Vieja"
        ? "stockCiudadVieja"
        : "stockCentro";
    const anterior = actualizacionActiva[campo];
    const fechaIso = new Date().toISOString();

    setArticulos((prev) =>
      prev.map((art) =>
        art.id === actualizacionActiva.id
          ? {
              ...art,
              [campo]: cantidad,
              fechaActualizacionIso: fechaIso,
            }
          : art
      )
    );
    registrarMovimientoConFecha(
      {
        tipo: "actualizacion",
        articuloId: actualizacionActiva.id,
        articuloNombre: actualizacionActiva.nombre,
        sucursal: localActualizacion,
        responsable: obtenerResponsable(),
        cantidad: Math.abs(cantidad - anterior),
        detalle:
          cantidad === anterior
            ? `Stock confirmado en ${localActualizacion}: ${anterior} → ${cantidad}`
            : `Stock actualizado en ${localActualizacion}: ${anterior} → ${cantidad}`,
      },
      fechaIso
    );
    setAviso(
      `Stock de "${actualizacionActiva.nombre}" confirmado en ${localActualizacion}: ${anterior} → ${cantidad}.`
    );
    setActualizacionActiva(null);
  }

  function confirmarOperacion(e: React.FormEvent) {
    e.preventDefault();
    if (!operacionActiva) return;

    const cant = enteroPositivo(cantidadOperacion);
    if (cant === null) {
      setAviso("Ingresá una cantidad entera mayor a 0.");
      return;
    }

    const { tipo, articulo } = operacionActiva;
    const autor = obtenerResponsable();

    if (tipo === "ingreso") {
      const fechaIso = new Date().toISOString();
      const anterior =
        localOperacion === "Ciudad Vieja"
          ? articulo.stockCiudadVieja
          : articulo.stockCentro;
      const siguiente = anterior + cant;

      setArticulos((prev) =>
        prev.map((a) => {
          if (a.id !== articulo.id) return a;
          return localOperacion === "Ciudad Vieja"
            ? {
                ...a,
                stockCiudadVieja: siguiente,
                fechaActualizacionIso: fechaIso,
              }
            : { ...a, stockCentro: siguiente, fechaActualizacionIso: fechaIso };
        })
      );

      registrarMovimientoConFecha({
        tipo: "ingreso",
        articuloId: articulo.id,
        articuloNombre: articulo.nombre,
        sucursal: localOperacion,
        responsable: autor,
        cantidad: cant,
        detalle: `Ingreso +${cant} en ${localOperacion} (${anterior} → ${siguiente})`,
      }, fechaIso);
      setAviso(`Ingreso +${cant} en ${localOperacion} registrado por ${autor}.`);
      setOperacionActiva(null);
      return;
    }

    if (tipo === "salida") {
      const fechaIso = new Date().toISOString();
      const disponible =
        localOperacion === "Ciudad Vieja"
          ? articulo.stockCiudadVieja
          : articulo.stockCentro;

      if (cant > disponible) {
        setAviso(
          `Stock insuficiente en ${localOperacion} (disponible: ${disponible}).`
        );
        return;
      }

      const siguiente = disponible - cant;
      setArticulos((prev) =>
        prev.map((a) => {
          if (a.id !== articulo.id) return a;
          return localOperacion === "Ciudad Vieja"
            ? {
                ...a,
                stockCiudadVieja: siguiente,
                fechaActualizacionIso: fechaIso,
              }
            : { ...a, stockCentro: siguiente, fechaActualizacionIso: fechaIso };
        })
      );

      registrarMovimientoConFecha({
        tipo: "salida",
        articuloId: articulo.id,
        articuloNombre: articulo.nombre,
        sucursal: localOperacion,
        responsable: autor,
        cantidad: cant,
        detalle: `Salida -${cant} en ${localOperacion} (${disponible} → ${siguiente})`,
      }, fechaIso);
      setAviso(`Salida -${cant} en ${localOperacion} registrada por ${autor}.`);
      setOperacionActiva(null);
      return;
    }

    if (tipo === "transferencia") {
      const fechaIso = new Date().toISOString();
      const origen: LocalId = localOperacion;
      const destino: LocalId =
        origen === "Ciudad Vieja" ? "Centro" : "Ciudad Vieja";
      const disponibleOrigen =
        origen === "Ciudad Vieja"
          ? articulo.stockCiudadVieja
          : articulo.stockCentro;

      if (cant > disponibleOrigen) {
        setAviso(
          `No hay stock suficiente en ${origen} para transferir ${cant} (disponible: ${disponibleOrigen}).`
        );
        return;
      }

      setArticulos((prev) =>
        prev.map((a) => {
          if (a.id !== articulo.id) return a;
          if (origen === "Ciudad Vieja") {
            return {
              ...a,
              stockCiudadVieja: a.stockCiudadVieja - cant,
              stockCentro: a.stockCentro + cant,
              fechaActualizacionIso: fechaIso,
            };
          }
          return {
            ...a,
            stockCentro: a.stockCentro - cant,
            stockCiudadVieja: a.stockCiudadVieja + cant,
            fechaActualizacionIso: fechaIso,
          };
        })
      );

      registrarMovimientoConFecha({
        tipo: "transferencia",
        articuloId: articulo.id,
        articuloNombre: articulo.nombre,
        sucursal: `${origen} → ${destino}`,
        responsable: autor,
        cantidad: cant,
        detalle: `Transferencia de ${cant}: ${origen} → ${destino}`,
      }, fechaIso);
      setAviso(
        `Transferencia de ${cant} (${origen} → ${destino}) registrada por ${autor}.`
      );
      setOperacionActiva(null);
    }
  }

  function handleEliminarArticulo(articulo: Articulo) {
    const ok = window.confirm(
      `¿Seguro que querés eliminar "${articulo.nombre}"? (Ciudad Vieja: ${articulo.stockCiudadVieja} | Centro: ${articulo.stockCentro})`
    );
    if (!ok) return;

    const autor = obtenerResponsable();
    setArticulos((prev) => prev.filter((a) => a.id !== articulo.id));
    registrarMovimiento({
      tipo: "baja",
      articuloId: articulo.id,
      articuloNombre: articulo.nombre,
      sucursal: vistaLocal,
      responsable: autor,
      cantidad: articulo.stockCiudadVieja + articulo.stockCentro,
      detalle: `Eliminado (tenía ${articulo.stockCiudadVieja} en Ciudad Vieja y ${articulo.stockCentro} en Centro)`,
    });
    if (operacionActiva?.articulo.id === articulo.id) {
      setOperacionActiva(null);
    }
    setAviso(`Se eliminó "${articulo.nombre}" y quedó registrado en el historial.`);
  }

  const articulosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return articulos;
    return articulos.filter((a) => a.nombre.toLowerCase().includes(q));
  }, [articulos, busqueda]);

  const movimientosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return [...movimientos]
      .filter((m) => {
        if (filtroTipo !== "todos" && m.tipo !== filtroTipo) return false;
        if (vistaLocal !== "Ambas") {
          if (!m.sucursal.includes(vistaLocal) && m.sucursal !== "Ambas") {
            return false;
          }
        }
        if (q) {
          const coincide =
            m.articuloNombre.toLowerCase().includes(q) ||
            m.responsable.toLowerCase().includes(q) ||
            m.detalle.toLowerCase().includes(q);
          if (!coincide) return false;
        }
        return true;
      })
      .sort(
        (a, b) => new Date(b.fechaIso).getTime() - new Date(a.fechaIso).getTime()
      );
  }, [movimientos, filtroTipo, vistaLocal, busqueda]);

  const resumenUnidades = useMemo(() => {
    return articulos.reduce(
      (acc, a) => ({
        cv: acc.cv + a.stockCiudadVieja,
        centro: acc.centro + a.stockCentro,
      }),
      { cv: 0, centro: 0 }
    );
  }, [articulos]);

  function exportarCsv() {
    const columnas = [
      "Día y hora",
      "Tipo",
      "Artículo",
      "Sucursal",
      "Quien hizo el cambio",
      "Cantidad",
      "Detalle",
    ];
    const filas = movimientosFiltrados.map((m) =>
      [
        formatearFechaHoraUY(m.fechaIso),
        m.tipo,
        m.articuloNombre,
        m.sucursal,
        m.responsable,
        m.cantidad,
        m.detalle,
      ]
        .map(escaparCsv)
        .join(";")
    );
    const contenido = [columnas.map(escaparCsv).join(";"), ...filas].join(
      "\r\n"
    );
    const blob = new Blob([contenido], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inventario-${vistaLocal.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#F7F4F1] text-neutral-900">
      <main className="mx-auto max-w-6xl space-y-5 p-6">
        {/* Encabezado limpio estilo foto 1 */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-300 pb-4">
          <div className="flex items-center gap-3">
            <Image
              src="/count-jirafa.png"
              alt="Count"
              width={56}
              height={56}
              unoptimized
              className="h-14 w-14 object-contain mix-blend-multiply"
            />
            <div>
              <h1 className="text-3xl font-black tracking-tight text-[#632D3B] -rotate-1">
                Count
              </h1>
              <p className="text-sm text-neutral-600">
                Control de inventario y stock
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-neutral-300 bg-white p-1 text-xs font-medium">
              {(["Ambas", "Ciudad Vieja", "Centro"] as VistaLocal[]).map(
                (v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVistaLocal(v)}
                    className={`rounded-md px-3 py-1.5 transition ${
                      vistaLocal === v
                        ? "bg-neutral-900 text-white"
                        : "text-neutral-700 hover:bg-neutral-100"
                    }`}
                  >
                    {v}
                  </button>
                )
              )}
            </div>

            <label className="flex items-center gap-2 text-sm">
              <span className="font-medium text-neutral-700">Quien opera:</span>
              <input
                type="text"
                value={responsable}
                onChange={(e) => setResponsable(e.target.value)}
                placeholder="Tu nombre"
                className="w-40 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm shadow-2xs focus:border-neutral-900 focus:outline-none"
              />
            </label>
          </div>
        </header>

        {/* Mini resumen en una fila limpia */}
        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-neutral-300 bg-white px-4 py-3">
            <p className="text-xs text-neutral-500">Artículos en catálogo</p>
            <p className="mt-0.5 text-xl font-bold">{articulos.length}</p>
          </div>
          <div className="rounded-lg border border-neutral-300 bg-white px-4 py-3">
            <p className="text-xs text-neutral-500">Stock Ciudad Vieja</p>
            <p className="mt-0.5 text-xl font-bold">{resumenUnidades.cv} u.</p>
          </div>
          <div className="rounded-lg border border-neutral-300 bg-white px-4 py-3">
            <p className="text-xs text-neutral-500">Stock Centro</p>
            <p className="mt-0.5 text-xl font-bold">
              {resumenUnidades.centro} u.
            </p>
          </div>
        </section>

        {aviso && (
          <div
            role="status"
            className="rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm text-neutral-800"
          >
            {aviso}
          </div>
        )}

        {/* Agregar artículo (de a una sucursal por vez, no de a dos) */}
        <section className="rounded-lg border border-neutral-300 bg-white p-5">
          <h2 className="mb-3 text-base font-bold">Agregar artículo</h2>
          <form
            onSubmit={handleAgregarArticulo}
            className="grid items-end gap-3 sm:grid-cols-12"
          >
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Nombre
              </label>
              <input
                type="text"
                placeholder="Nombre del artículo"
                value={nombreNuevo}
                onChange={(e) => setNombreNuevo(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Sucursal
              </label>
              <select
                disabled={vistaLocal !== "Ambas"}
                value={vistaLocal === "Ambas" ? sucursalAlta : vistaLocal}
                onChange={(e) => setSucursalAlta(e.target.value as LocalId)}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm disabled:bg-neutral-100 focus:border-neutral-900 focus:outline-none"
              >
                <option value="Ciudad Vieja">Ciudad Vieja</option>
                <option value="Centro">Centro</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Cantidad
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={cantidadAlta}
                onChange={(e) => setCantidadAlta(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-neutral-900 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-800"
              >
                Agregar
              </button>
            </div>
          </form>
        </section>

        {/* Listado de artículos con los 4 botones en la misma línea */}
        <section className="space-y-3 rounded-lg border border-neutral-300 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">
              Artículos ({articulosFiltrados.length}) — Vista: {vistaLocal}
            </h2>
            <input
              type="text"
              placeholder="Buscar artículo..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-60 rounded-lg border border-neutral-300 px-3 py-1.5 text-sm focus:border-neutral-900 focus:outline-none"
            />
          </div>

          <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
            {articulosFiltrados.map((art) => {
              const mostrarCV =
                vistaLocal === "Ambas" || vistaLocal === "Ciudad Vieja";
              const mostrarCentro =
                vistaLocal === "Ambas" || vistaLocal === "Centro";
              const fechaActualizacion = art.fechaActualizacionIso
                ? formatearFechaHoraUY(art.fechaActualizacionIso)
                : "Sin registro";

              return (
                <div
                  key={art.id}
                  className="flex flex-col justify-between gap-3 px-4 py-3 md:flex-row md:items-center"
                >
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <div className="flex flex-col">
                      <span className="font-semibold text-neutral-900">
                        {art.nombre}
                      </span>
                      <span className="text-[10px] text-neutral-500">
                        Actualizado: {fechaActualizacion}
                      </span>
                    </div>

                    {mostrarCV && (
                      <span
                        className={`rounded-md border px-2.5 py-0.5 text-xs ${
                          art.stockCiudadVieja <= art.stockMinimo
                            ? "border-amber-400 bg-amber-50 text-amber-900"
                            : "border-neutral-200 bg-neutral-50 text-neutral-700"
                        }`}
                      >
                        Ciudad Vieja: <strong>{art.stockCiudadVieja}</strong>
                      </span>
                    )}

                    {mostrarCentro && (
                      <span
                        className={`rounded-md border px-2.5 py-0.5 text-xs ${
                          art.stockCentro <= art.stockMinimo
                            ? "border-amber-400 bg-amber-50 text-amber-900"
                            : "border-neutral-200 bg-neutral-50 text-neutral-700"
                        }`}
                      >
                        Centro: <strong>{art.stockCentro}</strong>
                      </span>
                    )}
                  </div>

                  {/* Acciones en una sola línea */}
                  <div className="flex shrink-0 flex-nowrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => abrirActualizacion(art)}
                      className="rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
                    >
                      Actualizar
                    </button>
                    <button
                      type="button"
                      onClick={() => abrirOperacion("ingreso", art)}
                      className="rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
                    >
                      Ingreso
                    </button>
                    <button
                      type="button"
                      onClick={() => abrirOperacion("salida", art)}
                      className="rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
                    >
                      Salida
                    </button>
                    <button
                      type="button"
                      onClick={() => abrirOperacion("transferencia", art)}
                      className="rounded-md border border-neutral-300 bg-white px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
                    >
                      Transferir
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEliminarArticulo(art)}
                      aria-label="Eliminar"
                      title="Eliminar"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    >
                      <svg
                        role="img"
                        aria-label="Eliminar"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                      >
                        <title>Eliminar</title>
                        <path d="M3 6h18" />
                        <path d="M8 6V4h8v2" />
                        <path d="m19 6-1 14H6L5 6" />
                        <path d="M10 11v5M14 11v5" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}

            {articulosFiltrados.length === 0 && (
              <p className="p-4 text-sm text-neutral-500">
                No hay artículos para mostrar.
              </p>
            )}
          </div>
        </section>

        {/* Historial de movimientos */}
        <section className="space-y-3 rounded-lg border border-neutral-300 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">Historial de movimientos</h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="todos">Todos los movimientos</option>
                <option value="ingreso">Ingreso</option>
                <option value="salida">Salida</option>
                <option value="transferencia">Transferencia</option>
                <option value="actualizacion">Actualización de stock</option>
                <option value="baja">Baja / Eliminación</option>
              </select>
              <button
                type="button"
                onClick={exportarCsv}
                className="rounded-lg bg-neutral-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                Exportar CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-xs text-neutral-600">
                  <th className="py-2 pr-3">Día y hora</th>
                  <th className="px-3 py-2">Tipo</th>
                  <th className="px-3 py-2">Artículo</th>
                  <th className="px-3 py-2">Sucursal</th>
                  <th className="px-3 py-2">Quien hizo el cambio</th>
                  <th className="px-3 py-2">Cantidad</th>
                  <th className="py-2 pl-3">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {movimientosFiltrados.map((m) => (
                  <tr key={m.id} className="hover:bg-neutral-50">
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {formatearFechaHoraUY(m.fechaIso)}
                    </td>
                    <td className="px-3 py-2.5 capitalize">
                      {m.tipo === "actualizacion" ? "Actualización" : m.tipo}
                    </td>
                    <td className="px-3 py-2.5 font-medium">
                      {m.articuloNombre}
                    </td>
                    <td className="px-3 py-2.5">{m.sucursal}</td>
                    <td className="px-3 py-2.5">{m.responsable}</td>
                    <td className="px-3 py-2.5">{m.cantidad}</td>
                    <td className="py-2.5 pl-3 text-neutral-700">{m.detalle}</td>
                  </tr>
                ))}
                {movimientosFiltrados.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-4 text-neutral-500">
                      Todavía no hay movimientos registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Modal limpio para Ingreso, Salida o Transferir */}
      {operacionActiva && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setOperacionActiva(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={confirmarOperacion}
            className="w-full max-w-md space-y-4 rounded-lg border border-neutral-300 bg-white p-6 shadow-lg"
          >
            <div>
              <p className="text-xs font-semibold uppercase text-neutral-500">
                {operacionActiva.tipo}
              </p>
              <h3 className="text-lg font-bold">
                {operacionActiva.articulo.nombre}
              </h3>
              <p className="text-xs text-neutral-600">
                Ciudad Vieja: {operacionActiva.articulo.stockCiudadVieja} ·
                Centro: {operacionActiva.articulo.stockCentro} · Opera:{" "}
                <strong>{obtenerResponsable()}</strong>
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {operacionActiva.tipo === "transferencia"
                  ? "Sucursal de origen (descuenta de aquí)"
                  : "Sucursal"}
              </label>
              <select
                value={localOperacion}
                onChange={(e) => setLocalOperacion(e.target.value as LocalId)}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Ciudad Vieja">Ciudad Vieja</option>
                <option value="Centro">Centro</option>
              </select>
            </div>

            {operacionActiva.tipo === "transferencia" && (
              <p className="rounded-md bg-neutral-100 px-3 py-2 text-xs text-neutral-700">
                Destino:{" "}
                <strong>
                  {localOperacion === "Ciudad Vieja"
                    ? "Centro"
                    : "Ciudad Vieja"}
                </strong>
              </p>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Cantidad
              </label>
              <input
                ref={inputCantidadRef}
                type="number"
                min={1}
                step={1}
                value={cantidadOperacion}
                onChange={(e) => setCantidadOperacion(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOperacionActiva(null)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium"
              >
                Cancelar (Esc)
              </button>
              <button
                type="submit"
                className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Confirmar
              </button>
            </div>
          </form>
        </div>
      )}

      {actualizacionActiva && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Actualizar stock de ${actualizacionActiva.nombre}`}
          onClick={() => setActualizacionActiva(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={confirmarActualizacion}
            className="w-full max-w-md space-y-4 rounded-lg border border-neutral-300 bg-white p-6 shadow-lg"
          >
            <div>
              <p className="text-xs font-semibold uppercase text-neutral-500">
                Actualizar stock
              </p>
              <h3 className="text-lg font-bold">
                {actualizacionActiva.nombre}
              </h3>
              <p className="text-xs text-neutral-600">
                Opera: <strong>{obtenerResponsable()}</strong>
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Sucursal
              </label>
              <select
                value={localActualizacion}
                onChange={(e) => {
                  const sucursal = e.target.value as LocalId;
                  setLocalActualizacion(sucursal);
                  setCantidadActualizacion(
                    String(
                      sucursal === "Ciudad Vieja"
                        ? actualizacionActiva.stockCiudadVieja
                        : actualizacionActiva.stockCentro
                    )
                  );
                }}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Ciudad Vieja">Ciudad Vieja</option>
                <option value="Centro">Centro</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Stock confirmado
              </label>
              <input
                ref={inputCantidadRef}
                type="number"
                min={0}
                step={1}
                value={cantidadActualizacion}
                onChange={(e) => setCantidadActualizacion(e.target.value)}
                className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActualizacionActiva(null)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium"
              >
                Cancelar (Esc)
              </button>
              <button
                type="submit"
                className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Confirmar actualización
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
