"use client";

import { useEffect, useState } from "react";

type Sucursal = "Ciudad Vieja" | "Centro";
type VistaSucursal = Sucursal | "Ambas";
type TipoMovimiento = "ingreso" | "salida" | "transferencia" | "actualizacion";

type Producto = {
  id: number;
  nombre: string;
  categoria: string;
  stockCiudadVieja: number;
  stockCentro: number;
  stockMinimo: number;
};

type Movimiento = {
  id: number;
  fechaHora: string;
  tipo: TipoMovimiento;
  productoNombre: string;
  sucursalOrigen?: Sucursal;
  sucursalDestino?: Sucursal;
  cantidad: number;
  detalle: string;
};

const STORAGE_KEY_PRODUCTOS = "inventario_pro_v2_productos";
const STORAGE_KEY_MOVIMIENTOS = "inventario_pro_v2_movimientos";

export default function HomePage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [listoParaGuardar, setListoParaGuardar] = useState(false);

  const [vistaSucursal, setVistaSucursal] = useState<VistaSucursal>("Ambas");

  // Formulario de alta de producto (misma estructura y lógica)
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("General");
  const [cantidadInicial, setCantidadInicial] = useState("");
  const [sucursalAlta, setSucursalAlta] = useState<Sucursal>("Ciudad Vieja");
  const [stockMinimo, setStockMinimo] = useState("5");

  // Ventana modal por artículo para movimientos
  const [productoOperarId, setProductoOperarId] = useState<number | null>(null);
  const [tipoMov, setTipoMov] = useState<TipoMovimiento>("ingreso");
  const [sucursalMov, setSucursalMov] = useState<Sucursal>("Ciudad Vieja");
  const [sucursalOrigen, setSucursalOrigen] = useState<Sucursal>("Ciudad Vieja");
  const [sucursalDestino, setSucursalDestino] = useState<Sucursal>("Centro");
  const [cantidadMov, setCantidadMov] = useState("");
  const [mensajeMov, setMensajeMov] = useState<string | null>(null);
  const [errorMov, setErrorMov] = useState(false);

  // Filtros de tabla
  const [busqueda, setBusqueda] = useState("");
  const [soloStockBajo, setSoloStockBajo] = useState(false);

  // Edición en línea
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [editNombre, setEditNombre] = useState("");
  const [editCategoria, setEditCategoria] = useState("");
  const [editCiudadVieja, setEditCiudadVieja] = useState("");
  const [editCentro, setEditCentro] = useState("");
  const [editMinimo, setEditMinimo] = useState("");

  useEffect(() => {
    try {
      const guardadosProd = window.localStorage.getItem(STORAGE_KEY_PRODUCTOS);
      if (guardadosProd) {
        const parsedProd = JSON.parse(guardadosProd);
        if (Array.isArray(parsedProd)) {
          setProductos(parsedProd);
        }
      }

      const guardadosMov = window.localStorage.getItem(STORAGE_KEY_MOVIMIENTOS);
      if (guardadosMov) {
        const parsedMov = JSON.parse(guardadosMov);
        if (Array.isArray(parsedMov)) {
          setMovimientos(parsedMov);
        }
      }
    } catch {
      // Si el almacenamiento no está disponible, se continúa en memoria.
    } finally {
      setListoParaGuardar(true);
    }
  }, []);

  useEffect(() => {
    if (!listoParaGuardar) return;
    try {
      window.localStorage.setItem(STORAGE_KEY_PRODUCTOS, JSON.stringify(productos));
      window.localStorage.setItem(STORAGE_KEY_MOVIMIENTOS, JSON.stringify(movimientos));
    } catch {
      // Si falla el guardado local, la interfaz sigue funcionando.
    }
  }, [productos, movimientos, listoParaGuardar]);

  function obtenerStockEnVista(item: Producto): number {
    if (vistaSucursal === "Ciudad Vieja") return item.stockCiudadVieja;
    if (vistaSucursal === "Centro") return item.stockCentro;
    return item.stockCiudadVieja + item.stockCentro;
  }

  function registrarMovimiento(nuevo: Omit<Movimiento, "id" | "fechaHora">) {
    const fechaHora = new Date().toLocaleString("es-UY", {
      dateStyle: "short",
      timeStyle: "short",
    });
    setMovimientos((prev) => [
      { ...nuevo, id: Date.now() + Math.floor(Math.random() * 1000), fechaHora },
      ...prev,
    ]);
  }

  const totalProductos = productos.length;
  const totalUnidades = productos.reduce((acc, item) => acc + obtenerStockEnVista(item), 0);
  const cantidadStockBajo = productos.filter(
    (item) => obtenerStockEnVista(item) <= item.stockMinimo
  ).length;

  const textoFiltro = busqueda.trim().toLowerCase();
  const productosFiltrados = productos.filter((item) => {
    const coincideTexto =
      !textoFiltro ||
      item.nombre.toLowerCase().includes(textoFiltro) ||
      item.categoria.toLowerCase().includes(textoFiltro);
    const coincideStock = !soloStockBajo || obtenerStockEnVista(item) <= item.stockMinimo;
    return coincideTexto && coincideStock;
  });

  const productoOperando =
    productoOperarId !== null
      ? productos.find((p) => p.id === productoOperarId) ?? null
      : null;

  function abrirVentanaOperacion(item: Producto) {
    setProductoOperarId(item.id);
    setTipoMov("ingreso");
    const sucBase: Sucursal = vistaSucursal === "Centro" ? "Centro" : "Ciudad Vieja";
    setSucursalMov(sucBase);
    setSucursalOrigen(sucBase);
    setSucursalDestino(sucBase === "Ciudad Vieja" ? "Centro" : "Ciudad Vieja");
    setCantidadMov("");
    setMensajeMov(null);
    setErrorMov(false);
  }

  function cerrarVentanaOperacion() {
    setProductoOperarId(null);
    setCantidadMov("");
    setMensajeMov(null);
    setErrorMov(false);
  }

  function handleAgregarProducto(e: React.FormEvent) {
    e.preventDefault();

    const nombreLimpio = nombre.trim();
    const cantNum = Math.max(0, Number(cantidadInicial) || 0);
    const minimoNum = Math.max(0, Number(stockMinimo) || 0);

    if (!nombreLimpio) return;

    const nuevoId = Date.now();
    const nuevoProducto: Producto = {
      id: nuevoId,
      nombre: nombreLimpio,
      categoria: categoria.trim() || "General",
      stockCiudadVieja: sucursalAlta === "Ciudad Vieja" ? cantNum : 0,
      stockCentro: sucursalAlta === "Centro" ? cantNum : 0,
      stockMinimo: minimoNum,
    };

    setProductos((prev) => [nuevoProducto, ...prev]);
    setNombre("");
    setCantidadInicial("");

    if (cantNum > 0) {
      registrarMovimiento({
        tipo: "ingreso",
        productoNombre: nombreLimpio,
        sucursalDestino: sucursalAlta,
        cantidad: cantNum,
        detalle: `Alta inicial en ${sucursalAlta}`,
      });
    }
  }

  function handleEjecutarMovimiento(e: React.FormEvent) {
    e.preventDefault();
    setMensajeMov(null);
    setErrorMov(false);

    if (!productoOperando) {
      setMensajeMov("No se encontró el artículo seleccionado.");
      setErrorMov(true);
      return;
    }

    const cant = Number(cantidadMov);
    if (Number.isNaN(cant) || cant < 0) {
      setMensajeMov("Ingresá una cantidad válida.");
      setErrorMov(true);
      return;
    }

    if (tipoMov === "transferencia") {
      if (cant <= 0) {
        setMensajeMov("La transferencia debe ser mayor a 0 unidades.");
        setErrorMov(true);
        return;
      }
      if (sucursalOrigen === sucursalDestino) {
        setMensajeMov("Elegí una sucursal de origen y otra de destino distintas.");
        setErrorMov(true);
        return;
      }

      const disponibleOrigen =
        sucursalOrigen === "Ciudad Vieja"
          ? productoOperando.stockCiudadVieja
          : productoOperando.stockCentro;

      if (cant > disponibleOrigen) {
        setMensajeMov(
          `No hay suficiente stock en ${sucursalOrigen} (disponible: ${disponibleOrigen}).`
        );
        setErrorMov(true);
        return;
      }

      setProductos((prev) =>
        prev.map((item) => {
          if (item.id !== productoOperando.id) return item;
          const cv =
            sucursalOrigen === "Ciudad Vieja"
              ? item.stockCiudadVieja - cant
              : sucursalDestino === "Ciudad Vieja"
                ? item.stockCiudadVieja + cant
                : item.stockCiudadVieja;
          const ce =
            sucursalOrigen === "Centro"
              ? item.stockCentro - cant
              : sucursalDestino === "Centro"
                ? item.stockCentro + cant
                : item.stockCentro;
          return { ...item, stockCiudadVieja: cv, stockCentro: ce };
        })
      );

      registrarMovimiento({
        tipo: "transferencia",
        productoNombre: productoOperando.nombre,
        sucursalOrigen,
        sucursalDestino,
        cantidad: cant,
        detalle: `${cant} u. de ${sucursalOrigen} a ${sucursalDestino}`,
      });
      setCantidadMov("");
      setMensajeMov(`Transferencia registrada: ${cant} u. de ${sucursalOrigen} a ${sucursalDestino}.`);
      return;
    }

    if (tipoMov === "actualizacion") {
      const nuevoConteo = Math.floor(cant);
      const stockAnterior =
        sucursalMov === "Ciudad Vieja"
          ? productoOperando.stockCiudadVieja
          : productoOperando.stockCentro;

      setProductos((prev) =>
        prev.map((item) => {
          if (item.id !== productoOperando.id) return item;
          return sucursalMov === "Ciudad Vieja"
            ? { ...item, stockCiudadVieja: nuevoConteo }
            : { ...item, stockCentro: nuevoConteo };
        })
      );

      registrarMovimiento({
        tipo: "actualizacion",
        productoNombre: productoOperando.nombre,
        sucursalDestino: sucursalMov,
        cantidad: nuevoConteo,
        detalle: `Conteo en ${sucursalMov}: pasó de ${stockAnterior} a ${nuevoConteo} u.`,
      });
      setCantidadMov("");
      setMensajeMov(`Conteo actualizado en ${sucursalMov}: ${nuevoConteo} u.`);
      return;
    }

    if (cant <= 0) {
      setMensajeMov("Ingresá una cantidad mayor a 0.");
      setErrorMov(true);
      return;
    }

    const paso = Math.floor(cant);
    const stockActual =
      sucursalMov === "Ciudad Vieja"
        ? productoOperando.stockCiudadVieja
        : productoOperando.stockCentro;

    if (tipoMov === "salida" && paso > stockActual) {
      setMensajeMov(
        `Solo hay ${stockActual} u. en ${sucursalMov}. No se puede descontar más de lo disponible.`
      );
      setErrorMov(true);
      return;
    }

    const delta = tipoMov === "ingreso" ? paso : -paso;

    setProductos((prev) =>
      prev.map((item) => {
        if (item.id !== productoOperando.id) return item;
        if (sucursalMov === "Ciudad Vieja") {
          return { ...item, stockCiudadVieja: Math.max(0, item.stockCiudadVieja + delta) };
        }
        return { ...item, stockCentro: Math.max(0, item.stockCentro + delta) };
      })
    );

    registrarMovimiento({
      tipo: tipoMov,
      productoNombre: productoOperando.nombre,
      sucursalDestino: sucursalMov,
      cantidad: paso,
      detalle:
        tipoMov === "ingreso"
          ? `+${paso} u. ingresadas en ${sucursalMov}`
          : `-${paso} u. retiradas de ${sucursalMov}`,
    });

    setCantidadMov("");
    setMensajeMov(
      tipoMov === "ingreso"
        ? `Ingreso registrado: +${paso} u. en ${sucursalMov}.`
        : `Salida registrada: -${paso} u. en ${sucursalMov}.`
    );
  }

  function ajustarRapidoSucursal(id: number, sucursal: Sucursal, delta: number) {
    const prod = productos.find((p) => p.id === id);
    if (!prod) return;
    const actual = sucursal === "Ciudad Vieja" ? prod.stockCiudadVieja : prod.stockCentro;
    const siguiente = Math.max(0, actual + delta);
    if (siguiente === actual) return;

    setProductos((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        return sucursal === "Ciudad Vieja"
          ? { ...item, stockCiudadVieja: siguiente }
          : { ...item, stockCentro: siguiente };
      })
    );

    registrarMovimiento({
      tipo: delta > 0 ? "ingreso" : "salida",
      productoNombre: prod.nombre,
      sucursalDestino: sucursal,
      cantidad: Math.abs(delta),
      detalle: `${delta > 0 ? "+1" : "-1"} rápido en ${sucursal}`,
    });
  }

  function eliminarProducto(id: number) {
    if (editandoId === id) setEditandoId(null);
    if (productoOperarId === id) setProductoOperarId(null);
    setProductos((prev) => prev.filter((item) => item.id !== id));
  }

  function empezarEdicion(item: Producto) {
    setEditandoId(item.id);
    setEditNombre(item.nombre);
    setEditCategoria(item.categoria);
    setEditCiudadVieja(String(item.stockCiudadVieja));
    setEditCentro(String(item.stockCentro));
    setEditMinimo(String(item.stockMinimo));
  }

  function guardarEdicion(id: number) {
    const nombreLimpio = editNombre.trim();
    if (!nombreLimpio) return;

    const cvNum = Math.max(0, Math.floor(Number(editCiudadVieja) || 0));
    const ceNum = Math.max(0, Math.floor(Number(editCentro) || 0));
    const minNum = Math.max(0, Math.floor(Number(editMinimo) || 0));

    setProductos((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          nombre: nombreLimpio,
          categoria: editCategoria.trim() || "General",
          stockCiudadVieja: cvNum,
          stockCentro: ceNum,
          stockMinimo: minNum,
        };
      })
    );
    setEditandoId(null);
  }

  function exportarCsv() {
    if (productos.length === 0) return;

    const escapar = (valor: string | number) =>
      `"${String(valor).replaceAll('"', '""')}"`;

    const encabezados = [
      "Producto",
      "Categoría",
      "Ciudad Vieja",
      "Centro",
      "Total",
      "Stock mínimo",
    ];
    const filas = productos.map((item) =>
      [
        escapar(item.nombre),
        escapar(item.categoria),
        escapar(item.stockCiudadVieja),
        escapar(item.stockCentro),
        escapar(item.stockCiudadVieja + item.stockCentro),
        escapar(item.stockMinimo),
      ].join(",")
    );

    const contenidoCsv = "\uFEFF" + [encabezados.join(","), ...filas].join("\n");
    const blob = new Blob([contenidoCsv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "inventario-sucursales.csv";
    enlace.click();
    URL.revokeObjectURL(url);
  }

  function vaciarTodo() {
    if (productos.length === 0 && movimientos.length === 0) return;
    const confirmar = window.confirm(
      "¿Seguro que querés borrar todos los productos y movimientos guardados?"
    );
    if (!confirmar) return;
    setEditandoId(null);
    setProductoOperarId(null);
    setProductos([]);
    setMovimientos([]);
    setMensajeMov(null);
    setErrorMov(false);
  }

  const sucursalAjusteRapido: Sucursal =
    vistaSucursal === "Centro" ? "Centro" : "Ciudad Vieja";

  function renderIndicadorEstado(stockEnVista: number, stockMinimo: number) {
    if (stockEnVista <= 0) {
      return (
        <span
          style={{
            backgroundColor: "var(--estado-agotado-bg)",
            color: "var(--estado-agotado-tx)",
          }}
          className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums"
        >
          Agotado (0 u.)
        </span>
      );
    }
    if (stockEnVista <= stockMinimo) {
      return (
        <span
          style={{
            backgroundColor: "var(--estado-bajo-bg)",
            color: "var(--estado-bajo-tx)",
          }}
          className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums"
        >
          Stock bajo ({stockEnVista} / mín. {stockMinimo})
        </span>
      );
    }
    return (
      <span
        style={{
          backgroundColor: "var(--estado-ok-bg)",
          color: "var(--estado-ok-tx)",
        }}
        className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums"
      >
        Disponible ({stockEnVista} u.)
      </span>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--color-marfil)] text-[var(--color-carbon)]">
      {/* Menú lateral: Bordó principal (#702D3D) */}
      <aside className="w-full md:w-64 shrink-0 bg-[var(--color-bordo)] text-[var(--color-blanco)] p-5 md:p-6 flex flex-col justify-between gap-6">
        <div className="space-y-6">
          <div className="border-b border-[var(--color-bordo-sec)] pb-4 flex items-center gap-3">
            <span
              aria-hidden="true"
              className="h-8 w-8 rounded-lg bg-[var(--color-bordo-sec)] border border-[var(--color-beige)]/40 flex items-center justify-center text-xs font-semibold tracking-tight text-[var(--color-blanco)]"
            >
              IN
            </span>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-rosa)]">
                Inventario
              </p>
              <p className="text-base font-semibold leading-tight text-[var(--color-blanco)]">
                Sucursales
              </p>
            </div>
          </div>

          <nav aria-label="Navegación de sucursales" className="space-y-1.5">
            <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-[var(--color-rosa)]">
              Vista de stock
            </p>
            {(["Ambas", "Ciudad Vieja", "Centro"] as VistaSucursal[]).map((opcion) => {
              const activa = vistaSucursal === opcion;
              return (
                <button
                  key={opcion}
                  type="button"
                  onClick={() => setVistaSucursal(opcion)}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition cursor-pointer ${
                    activa
                      ? "bg-[var(--color-bordo-sec)] text-[var(--color-blanco)]"
                      : "text-[var(--color-blanco)]/90 hover:bg-[var(--color-bordo-sec)]/60"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        activa ? "bg-[var(--color-beige)]" : "bg-[var(--color-rosa)]/70"
                      }`}
                    />
                    {opcion}
                  </span>
                  {activa && (
                    <span className="text-[11px] font-medium text-[var(--color-rosa)]">
                      Activa
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[var(--color-bordo-sec)] pt-4 text-xs text-[var(--color-rosa)] space-y-1">
          <p className="font-medium text-[var(--color-blanco)]">Ciudad Vieja y Centro</p>
          <p className="tabular-nums">{movimientos.length} movimiento(s) registrados</p>
        </div>
      </aside>

      {/* Área principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Barra superior: Marfil cálido (#F7F3F1) con título en Bordó principal (#702D3D) */}
        <header className="bg-[var(--color-marfil)] border-b border-[var(--color-beige)] px-5 py-4 md:px-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--color-bordo-sec)]">
              Sucursal activa: {vistaSucursal}
            </p>
            <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-[var(--color-bordo)]">
              Control de Stock e Inventario
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportarCsv}
              disabled={productos.length === 0}
              className="btn-primario px-3.5 py-2 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={vaciarTodo}
              disabled={productos.length === 0 && movimientos.length === 0}
              className="btn-secundario px-3.5 py-2 text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Vaciar todo
            </button>
          </div>
        </header>

        <main className="max-w-6xl w-full mx-auto p-5 md:p-8 space-y-6">
          {/* Tarjetas superiores: Blanco (#FFFFFF) con borde Beige tostado (#D5B9A7) */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <article className="panel-card p-4 md:p-5">
              <p className="text-xs font-medium text-[var(--color-bordo-sec)]">
                Productos registrados
              </p>
              <p className="mt-1.5 text-2xl md:text-3xl font-semibold text-[var(--color-carbon)] tabular-nums">
                {totalProductos}
              </p>
              <p className="mt-1 text-xs text-[var(--color-carbon)]/70">
                Catálogo compartido entre locales
              </p>
            </article>

            <article className="panel-card p-4 md:p-5">
              <p className="text-xs font-medium text-[var(--color-bordo-sec)]">
                Unidades ({vistaSucursal})
              </p>
              <p className="mt-1.5 text-2xl md:text-3xl font-semibold text-[var(--color-carbon)] tabular-nums">
                {totalUnidades}
              </p>
              <p className="mt-1 text-xs text-[var(--color-carbon)]/70 tabular-nums">
                {movimientos.length} movimiento(s) en registro
              </p>
            </article>

            <article className="panel-card p-4 md:p-5">
              <p className="text-xs font-medium text-[var(--color-bordo-sec)]">
                Stock bajo ({vistaSucursal})
              </p>
              <div className="mt-1.5 flex items-center gap-2.5">
                <p className="text-2xl md:text-3xl font-semibold text-[var(--color-carbon)] tabular-nums">
                  {cantidadStockBajo}
                </p>
                <span
                  style={{
                    backgroundColor:
                      cantidadStockBajo > 0 ? "var(--estado-bajo-bg)" : "var(--estado-ok-bg)",
                    color:
                      cantidadStockBajo > 0 ? "var(--estado-bajo-tx)" : "var(--estado-ok-tx)",
                  }}
                  className="rounded-full px-2 py-0.5 text-xs font-medium"
                >
                  {cantidadStockBajo > 0 ? "Atención" : "Normal"}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--color-carbon)]/70">
                Igual o por debajo del mínimo
              </p>
            </article>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Formulario para agregar nuevo producto */}
            <form onSubmit={handleAgregarProducto} className="panel-card p-5 space-y-4">
              <div className="border-b border-[var(--color-beige)] pb-3">
                <h2 className="text-base font-semibold text-[var(--color-bordo)]">
                  Nuevo producto
                </h2>
                <p className="text-xs text-[var(--color-carbon)]/70 mt-0.5">
                  Alta de artículo con stock inicial por sucursal.
                </p>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--color-carbon)]" htmlFor="nombre">
                  Nombre del producto
                </label>
                <input
                  id="nombre"
                  type="text"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Brownie clásico"
                  className="campo-entrada w-full px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    className="block text-xs font-medium text-[var(--color-carbon)]"
                    htmlFor="categoria"
                  >
                    Categoría
                  </label>
                  <input
                    id="categoria"
                    type="text"
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    placeholder="Ej. Pastelería"
                    className="campo-entrada w-full px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    className="block text-xs font-medium text-[var(--color-carbon)]"
                    htmlFor="suc-alta"
                  >
                    Cargar stock en
                  </label>
                  <select
                    id="suc-alta"
                    value={sucursalAlta}
                    onChange={(e) => setSucursalAlta(e.target.value as Sucursal)}
                    className="campo-entrada w-full px-3 py-2 text-sm"
                  >
                    <option value="Ciudad Vieja">Ciudad Vieja</option>
                    <option value="Centro">Centro</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    className="block text-xs font-medium text-[var(--color-carbon)]"
                    htmlFor="cantidad-alta"
                  >
                    Cantidad inicial
                  </label>
                  <input
                    id="cantidad-alta"
                    type="number"
                    min="0"
                    value={cantidadInicial}
                    onChange={(e) => setCantidadInicial(e.target.value)}
                    placeholder="0"
                    className="campo-entrada w-full px-3 py-2 text-sm tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    className="block text-xs font-medium text-[var(--color-carbon)]"
                    htmlFor="minimo"
                  >
                    Stock mínimo
                  </label>
                  <input
                    id="minimo"
                    type="number"
                    min="0"
                    value={stockMinimo}
                    onChange={(e) => setStockMinimo(e.target.value)}
                    placeholder="5"
                    className="campo-entrada w-full px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn-primario w-full px-4 py-2 text-sm font-medium cursor-pointer"
              >
                Agregar al catálogo
              </button>
            </form>

            {/* Panel de stock por sucursal */}
            <div className="panel-card lg:col-span-2 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--color-beige)] pb-3">
                <div>
                  <h2 className="text-base font-semibold text-[var(--color-bordo)]">
                    Stock por sucursal
                  </h2>
                  <p className="text-xs text-[var(--color-carbon)]/70">
                    Usá <strong>Operar</strong> en cada artículo para ingresos, salidas, transferencias o conteo.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar producto..."
                    className="campo-entrada px-3 py-1.5 text-xs sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setSoloStockBajo((prev) => !prev)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                      soloStockBajo
                        ? "bg-[var(--color-bordo-sec)] text-[var(--color-blanco)]"
                        : "btn-secundario"
                    }`}
                  >
                    {soloStockBajo ? "Stock bajo activo" : "Filtrar bajo"}
                  </button>
                  {(busqueda || soloStockBajo) && (
                    <button
                      type="button"
                      onClick={() => {
                        setBusqueda("");
                        setSoloStockBajo(false);
                      }}
                      className="rounded-lg border border-[var(--color-beige)] bg-[var(--color-marfil)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-carbon)] hover:bg-[var(--color-rosa)] cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>

              {productos.length === 0 ? (
                <div className="rounded-lg bg-[var(--color-rosa)]/45 border border-[var(--color-beige)] px-4 py-8 text-center">
                  <p className="text-sm font-medium text-[var(--color-carbon)]">
                    Todavía no hay productos cargados.
                  </p>
                  <p className="text-xs text-[var(--color-carbon)]/75 mt-1">
                    Usá el formulario para agregar el primer artículo al inventario.
                  </p>
                </div>
              ) : productosFiltrados.length === 0 ? (
                <div className="rounded-lg bg-[var(--color-rosa)]/45 border border-[var(--color-beige)] px-4 py-8 text-center">
                  <p className="text-sm font-medium text-[var(--color-carbon)]">
                    No hay productos que coincidan con el filtro actual.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[var(--color-beige)]">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[var(--color-bordo)] text-[var(--color-blanco)]">
                        <th className="py-2.5 px-3 font-medium">Producto</th>
                        <th className="py-2.5 px-2.5 font-medium">Ciudad Vieja</th>
                        <th className="py-2.5 px-2.5 font-medium">Centro</th>
                        <th className="py-2.5 px-2.5 font-medium">Estado ({vistaSucursal})</th>
                        <th className="py-2.5 px-3 font-medium text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {productosFiltrados.map((item) => {
                        const stockEnVista = obtenerStockEnVista(item);
                        const estaEditando = editandoId === item.id;

                        if (estaEditando) {
                          return (
                            <tr
                              key={item.id}
                              className="border-b border-[var(--color-beige)] bg-[var(--color-rosa)]/45"
                            >
                              <td className="py-2.5 px-2.5 space-y-1">
                                <input
                                  type="text"
                                  value={editNombre}
                                  onChange={(e) => setEditNombre(e.target.value)}
                                  className="campo-entrada w-full px-2 py-1 text-xs"
                                />
                                <input
                                  type="text"
                                  value={editCategoria}
                                  onChange={(e) => setEditCategoria(e.target.value)}
                                  className="campo-entrada w-full px-2 py-1 text-xs"
                                />
                              </td>
                              <td className="py-2.5 px-2.5">
                                <input
                                  type="number"
                                  min="0"
                                  value={editCiudadVieja}
                                  onChange={(e) => setEditCiudadVieja(e.target.value)}
                                  className="campo-entrada w-16 px-2 py-1 text-xs tabular-nums"
                                />
                              </td>
                              <td className="py-2.5 px-2.5">
                                <input
                                  type="number"
                                  min="0"
                                  value={editCentro}
                                  onChange={(e) => setEditCentro(e.target.value)}
                                  className="campo-entrada w-16 px-2 py-1 text-xs tabular-nums"
                                />
                              </td>
                              <td className="py-2.5 px-2.5">
                                <input
                                  type="number"
                                  min="0"
                                  value={editMinimo}
                                  onChange={(e) => setEditMinimo(e.target.value)}
                                  title="Stock mínimo"
                                  className="campo-entrada w-16 px-2 py-1 text-xs tabular-nums"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                                <button
                                  type="button"
                                  onClick={() => guardarEdicion(item.id)}
                                  className="btn-primario px-2.5 py-1 text-xs font-medium cursor-pointer"
                                >
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditandoId(null)}
                                  className="btn-secundario px-2.5 py-1 text-xs font-medium cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr
                            key={item.id}
                            className="border-b border-[var(--color-beige)] last:border-b-0 bg-[var(--color-blanco)] hover:bg-[var(--color-marfil)] transition-colors"
                          >
                            <td className="py-3 px-3">
                              <p className="font-medium text-[var(--color-carbon)]">
                                {item.nombre}
                              </p>
                              <p className="text-xs text-[var(--color-bordo-sec)]">
                                {item.categoria}
                              </p>
                            </td>
                            <td className="py-3 px-2.5 font-semibold text-[var(--color-carbon)] tabular-nums">
                              {item.stockCiudadVieja}
                            </td>
                            <td className="py-3 px-2.5 font-semibold text-[var(--color-carbon)] tabular-nums">
                              {item.stockCentro}
                            </td>
                            <td className="py-3 px-2.5">
                              {renderIndicadorEstado(stockEnVista, item.stockMinimo)}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() => abrirVentanaOperacion(item)}
                                className="btn-primario px-2.5 py-1 text-xs font-medium cursor-pointer"
                              >
                                Operar
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  ajustarRapidoSucursal(item.id, sucursalAjusteRapido, -1)
                                }
                                className="rounded-lg border border-[var(--color-beige)] bg-[var(--color-marfil)] px-2 py-1 text-xs font-medium text-[var(--color-carbon)] hover:bg-[var(--color-rosa)] tabular-nums cursor-pointer"
                              >
                                -1
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  ajustarRapidoSucursal(item.id, sucursalAjusteRapido, 1)
                                }
                                className="rounded-lg border border-[var(--color-beige)] bg-[var(--color-marfil)] px-2 py-1 text-xs font-medium text-[var(--color-carbon)] hover:bg-[var(--color-rosa)] tabular-nums cursor-pointer"
                              >
                                +1
                              </button>
                              <button
                                type="button"
                                onClick={() => empezarEdicion(item)}
                                className="btn-secundario px-2.5 py-1 text-xs font-medium cursor-pointer"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => eliminarProducto(item.id)}
                                style={{
                                  backgroundColor: "var(--estado-agotado-bg)",
                                  color: "var(--estado-agotado-tx)",
                                }}
                                className="rounded-lg px-2.5 py-1 text-xs font-medium hover:opacity-90 cursor-pointer"
                              >
                                Eliminar
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </main>
      </div>

      {/* Ventana modal por artículo */}
      {productoOperando && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-carbon)]/45 p-4"
          onClick={cerrarVentanaOperacion}
        >
          <div
            className="panel-card w-full max-w-md p-6 shadow-lg space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--color-beige)] pb-4">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-bordo-sec)]">
                  Operación por artículo
                </span>
                <h2 className="mt-0.5 text-lg font-semibold text-[var(--color-bordo)]">
                  {productoOperando.nombre}
                </h2>
                <p className="mt-1 text-xs text-[var(--color-carbon)]/80 tabular-nums">
                  Ciudad Vieja:{" "}
                  <strong className="text-[var(--color-carbon)]">
                    {productoOperando.stockCiudadVieja}
                  </strong>{" "}
                  · Centro:{" "}
                  <strong className="text-[var(--color-carbon)]">
                    {productoOperando.stockCentro}
                  </strong>{" "}
                  · Mínimo:{" "}
                  <strong className="text-[var(--color-carbon)]">
                    {productoOperando.stockMinimo}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={cerrarVentanaOperacion}
                className="btn-secundario px-2.5 py-1 text-xs font-medium cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={handleEjecutarMovimiento} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "ingreso", label: "Ingreso (+)" },
                    { id: "salida", label: "Salida (-)" },
                    { id: "transferencia", label: "Transferencia" },
                    { id: "actualizacion", label: "Conteo / Act." },
                  ] as { id: TipoMovimiento; label: string }[]
                ).map((t) => {
                  const seleccionado = tipoMov === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTipoMov(t.id);
                        setMensajeMov(null);
                        setErrorMov(false);
                      }}
                      className={`rounded-lg px-2.5 py-2 text-xs font-medium transition cursor-pointer ${
                        seleccionado
                          ? "bg-[var(--color-bordo-sec)] text-[var(--color-blanco)]"
                          : "bg-[var(--color-marfil)] text-[var(--color-carbon)] border border-[var(--color-beige)] hover:bg-[var(--color-rosa)]"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {tipoMov === "transferencia" ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      className="block text-xs font-medium text-[var(--color-carbon)]"
                      htmlFor="modal-origen"
                    >
                      Desde sucursal
                    </label>
                    <select
                      id="modal-origen"
                      value={sucursalOrigen}
                      onChange={(e) => setSucursalOrigen(e.target.value as Sucursal)}
                      className="campo-entrada w-full px-3 py-2 text-sm"
                    >
                      <option value="Ciudad Vieja">Ciudad Vieja</option>
                      <option value="Centro">Centro</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      className="block text-xs font-medium text-[var(--color-carbon)]"
                      htmlFor="modal-destino"
                    >
                      Hacia sucursal
                    </label>
                    <select
                      id="modal-destino"
                      value={sucursalDestino}
                      onChange={(e) => setSucursalDestino(e.target.value as Sucursal)}
                      className="campo-entrada w-full px-3 py-2 text-sm"
                    >
                      <option value="Centro">Centro</option>
                      <option value="Ciudad Vieja">Ciudad Vieja</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <label
                    className="block text-xs font-medium text-[var(--color-carbon)]"
                    htmlFor="modal-suc"
                  >
                    Sucursal
                  </label>
                  <select
                    id="modal-suc"
                    value={sucursalMov}
                    onChange={(e) => setSucursalMov(e.target.value as Sucursal)}
                    className="campo-entrada w-full px-3 py-2 text-sm"
                  >
                    <option value="Ciudad Vieja">Ciudad Vieja</option>
                    <option value="Centro">Centro</option>
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label
                  className="block text-xs font-medium text-[var(--color-carbon)]"
                  htmlFor="modal-cant"
                >
                  {tipoMov === "actualizacion"
                    ? "Cantidad real contada en el local"
                    : "Cantidad de unidades"}
                </label>
                <input
                  id="modal-cant"
                  type="number"
                  min="0"
                  value={cantidadMov}
                  onChange={(e) => setCantidadMov(e.target.value)}
                  placeholder={tipoMov === "actualizacion" ? "Ej. 12" : "Ej. 5"}
                  autoFocus
                  className="campo-entrada w-full px-3 py-2 text-sm tabular-nums"
                />
              </div>

              {mensajeMov && (
                <p
                  style={{
                    backgroundColor: errorMov ? "var(--estado-agotado-bg)" : "var(--estado-ok-bg)",
                    color: errorMov ? "var(--estado-agotado-tx)" : "var(--estado-ok-tx)",
                  }}
                  className="rounded-lg px-3 py-2 text-xs font-medium"
                >
                  {mensajeMov}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={cerrarVentanaOperacion}
                  className="btn-secundario px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Listo
                </button>
                <button
                  type="submit"
                  className="btn-primario px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Confirmar movimiento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
