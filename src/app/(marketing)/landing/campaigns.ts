import type { Network } from "@/components/NetworkIcon";

// Sample campaigns, not clients: what a month's campaign contains for each
// kind of business. The numbers are production (what gets made and
// published), never sales. When a client agrees to share real results, add
// them here with `real: true` and the page stops calling them examples.
export type CampaignType = "ventas" | "reservas" | "lanzamiento";

export const TYPE_LABEL: Record<CampaignType, string> = {
  ventas: "Vender más",
  reservas: "Llenar la agenda",
  lanzamiento: "Lanzar algo nuevo",
};

export type Case = {
  id: string;
  industry: "Comida" | "Belleza" | "Moda" | "Salud";
  type: CampaignType;
  business: string;
  handle: string;
  campaign: string;
  scenes: string[];
  caption: string;
  videos: number;
  posts: number;
  networks: Network[];
  week: string[];
  real?: boolean;
};

export const CASES: Case[] = [
  {
    id: "pizzeria",
    industry: "Comida",
    type: "ventas",
    business: "Pizzería",
    handle: "@pizzeriadonleo",
    campaign: "Viernes 2x1",
    scenes: ["¿Por qué esta masa duerme 48 horas?", "Horno a 400 °C", "Viernes 2x1", "Escríbenos"],
    caption: "48 horas de reposo para la masa más rica de la zona. Este viernes, 2x1.",
    videos: 3,
    posts: 12,
    networks: ["instagram", "facebook", "tiktok", "youtube"],
    week: ["Lun: el proceso", "Mié: pregunta a clientes", "Vie: 2x1", "Dom: pedidos"],
  },
  {
    id: "barberia",
    industry: "Belleza",
    type: "reservas",
    business: "Barbería",
    handle: "@barberkingstudio",
    campaign: "Martes a jueves lleno",
    scenes: ["Antes", "Después", "30 minutos", "Reserva tu martes"],
    caption: "Fade limpio en 30 minutos. De martes a jueves hay turno para ti.",
    videos: 2,
    posts: 8,
    networks: ["instagram", "tiktok"],
    week: ["Mar: antes y después", "Jue: cuidado en casa", "Sáb: detrás de cámara"],
  },
  {
    id: "boutique",
    industry: "Moda",
    type: "lanzamiento",
    business: "Tienda de ropa",
    handle: "@lunaboutique",
    campaign: "Nueva colección",
    scenes: ["1 chaqueta", "3 outfits", "Tallas S a XL", "Ya en tienda"],
    caption: "Una chaqueta, tres formas de usarla. La colección ya está en tienda.",
    videos: 4,
    posts: 16,
    networks: ["instagram", "facebook", "tiktok"],
    week: ["Lun: lanzamiento", "Mié: cómo combinarla", "Vie: tallas", "Sáb: en el probador"],
  },
  {
    id: "dental",
    industry: "Salud",
    type: "reservas",
    business: "Clínica dental",
    handle: "@sonrisanorte",
    campaign: "Limpieza de temporada",
    scenes: ["¿Hace cuánto fue tu última limpieza?", "40 minutos", "Sin sorpresas", "Agenda aquí"],
    caption: "Te contamos paso a paso qué pasa en una limpieza. Elige tu hora.",
    videos: 2,
    posts: 8,
    networks: ["instagram", "facebook"],
    week: ["Lun: duda frecuente", "Mié: paso a paso", "Vie: agenda"],
  },
  {
    id: "cafe",
    industry: "Comida",
    type: "lanzamiento",
    business: "Cafetería",
    handle: "@cafealtura",
    campaign: "Menú de la mañana",
    scenes: ["7:00 am", "Café recién tostado", "Menú nuevo", "Te esperamos"],
    caption: "Estrenamos desayunos. Café de altura y pan del día, desde las 7.",
    videos: 3,
    posts: 12,
    networks: ["instagram", "tiktok", "youtube"],
    week: ["Lun: el tostado", "Mié: menú nuevo", "Sáb: la primera taza"],
  },
  {
    id: "unas",
    industry: "Belleza",
    type: "ventas",
    business: "Estudio de uñas",
    handle: "@estudiomarea",
    campaign: "Paquete de fiestas",
    scenes: ["Elige tu color", "Así queda", "Manos + pies", "Regálalo hoy"],
    caption: "El paquete de manos y pies, listo para regalar. Escríbenos.",
    videos: 2,
    posts: 10,
    networks: ["instagram", "facebook", "tiktok"],
    week: ["Mar: elige el color", "Jue: resultado", "Sáb: tarjeta de regalo"],
  },
];
