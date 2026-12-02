export type TipoMovimiento =
  | "ingreso"
  | "egreso"
  | "reparto"
  | "ajuste"
  | "actualizacion"
  | "baja";

export interface Articulo {
  id: string;
  nombre: string;
  ambito: string;
  stock: number;
}

export interface RegistroHistorial {
  id: string;
  fechaIso: string;
  tipo: TipoMovimiento;
  articuloId: string;
  articuloNombre: string;
  ambito: string;
  cantidad: number;
  detalle: string;
  valorAnterior?: number;
  valorNuevo?: number;
}

export interface EstadoInventario {
  articulos: Articulo[];
  historial: RegistroHistorial[];
}

export type AccionInventario =
  | {
      type: "CREAR_ARTICULO";
      nombre: string;
      ambito: string;
      stock: number;
      fechaIso?: string;
    }
  | {
      type: "AJUSTAR_STOCK";
      articuloId: string;
      delta: number;
      detalle?: string;
      fechaIso?: string;
    }
  | {
      type: "ELIMINAR_ARTICULO";
      articuloId: string;
      fechaIso?: string;
    }
  | {
      type: "HIDRATAR";
      articulos: Articulo[];
      historial: RegistroHistorial[];
    };
    