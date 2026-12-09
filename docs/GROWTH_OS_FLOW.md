# AI Growth OS: el ciclo de 4 etapas (2026-12-09)

El producto es un sistema que lleva del contenido al cliente, no un generador de videos. Funciona solo con **Claude** (piensa) e **Higgsfield** (produce), con las keys de cada cliente. El plan cuesta $100/mes y el consumo de IA lo paga el cliente en sus propias cuentas.

## Navegación

Resumen → **1 Detectar oportunidades** → **2 Crear campañas** → **3 Distribuir y captar** → **4 Aprender y optimizar** → Negocio (perfil, claves y consumo, conexiones, equipo). Ver `src/components/business/modules.ts`.

| Etapa | Pestañas | Qué hace |
|---|---|---|
| 1 Oportunidades | Oportunidades, Competencia | `scanOpportunities` (opportunity-actions.ts → `lib/opportunities.ts`). Claude cruza el perfil, las fechas comerciales, la competencia, las señales de redes y los resultados de campañas anteriores. Propone qué vender, qué promoción lanzar y qué comunicar. Cada propuesta se convierte en campaña con un clic. |
| 2 Campañas | Campañas, Guiones, Creativos, Videos | Empieza con «¿Qué quieres conseguir esta semana?» (GoalPicker). Claude arma la campaña con objetivo, meta medible, variantes por público, piezas, captación (canal y mensaje de WhatsApp preconfigurado) y cómo medirla. Higgsfield genera las escenas e imágenes. |
| 3 Distribuir y captar | Calendario, Publicaciones, Enlaces y WhatsApp, Leads | Publica y lleva al canal. Desde la campaña, un clic crea su enlace de WhatsApp medible con el mensaje preconfigurado. |
| 4 Aprender | Resultados, Asistente | Muestra el embudo de cada campaña: piezas → publicadas → clics → consultas → ventas (`lib/growthMemory.ts`, `lib/campaignFunnel.ts`). |

## Business Brain + Growth Intelligence

- **Business Brain:** el perfil del negocio (`formatBusinessContext`) va en cada prompt.
- **Growth Intelligence:** `campaignLearnings` resume qué trajo cada campaña anterior en clics, consultas y ventas. Ese resumen entra en el prompt de cada campaña nueva y en el análisis de oportunidades, así el sistema repite lo que funcionó para ese negocio. No inventa cifras y no promete resultados.

## Consumo de IA

- Cada llamada a Claude registra sus tokens y su costo estimado en `AiUsageEvent` (precios en `lib/aiUsage.ts`).
- Cada generación de Higgsfield registra el costo que devuelve el endpoint `/estimate` de Higgsfield.
- En *Negocio → Claves y consumo* se ve el consumo del mes, la proyección, el desglose por función y un tope mensual por proveedor. Al llegar al tope, las llamadas se bloquean antes de gastar.

## Limitaciones conocidas

- Claude no oye el audio. Los subtítulos de un video subido salen del texto que el dueño escribe al subirlo; si no escribe nada, el video sale sin subtítulos. La revisión y la edición trabajan sobre fotogramas.
- Higgsfield no ofrece un endpoint de saldo. El consumo que mostramos es lo registrado por el sistema.
