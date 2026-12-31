# Plan y créditos (2026-12-23)

Un solo plan, **US$149/mes por negocio**, con **4.000 créditos de IA** al mes. Lo demás se compra con recargas. El cliente no conecta claves: Claude e Higgsfield corren con las cuentas de la plataforma.

**1 crédito = US$0,01 de costo real de IA.**

## Cuentas

PayPhone cobra 5% + IVA (15%) de esa comisión = 5,75%. "Queda" = después de PayPhone y con todos los créditos gastados. No incluye el IVA de la venta ni otros impuestos.

| Venta | Créditos | Costo IA máx. | Queda | Videos de 30 s |
|---|---|---|---|---|
| Plan $149 | 4.000 | $40 | $100,43 | ≈ 7 |
| Recarga $25 | 1.750 | $17,50 | $6,06 | ≈ 3 |
| Recarga $50 | 3.750 | $37,50 | $9,63 | ≈ 7 |
| Recarga $100 | 8.000 | $80 | $14,25 | ≈ 16 |

Un video de 30 s (5 escenas de 6 s, modo automático) cuesta ≈ $4,55: $4,23 de Higgsfield y $0,32 de Claude. Se calcula a $5 para dejar margen a repetir una escena de vez en cuando; se apartan $2 al mes para campañas, ideas y asistente.

Precio y créditos del plan se cambian en `/admin` → Cobro. Las recargas, en `CREDIT_PACKS` (`src/lib/plan.ts`).

En la landing el plan se cuenta como **$99 el sistema + $50 en créditos** (`planParts`). Es una forma de decirlo, no un cambio de precio: los 4.000 créditos valen $50 al mejor precio de recarga (la de $100 da 8.000). Si cambian el precio, los créditos o las recargas, esas cifras se recalculan solas.

## Reglas

- Los créditos del plan se reinician cada mes y no se acumulan; los extra no vencen y se usan después.
- Pagar antes de tiempo no duplica créditos: llegan cuando empieza el mes nuevo.
- Video e imagen: se toma el precio **antes** de generar y se devuelve si falla. Claude: se exige el costo típico de la tarea y después se cobra el real.
- La fila del negocio se bloquea al cobrar: dos escenas a la vez no gastan el mismo crédito.
- Sin las dos claves de la plataforma en `/admin`, los pagos quedan pausados.
- Los negocios del administrador no consumen créditos.
- Pagos anteriores al 2026-12-23 ($99) solo dan tiempo; sus créditos llegan con el siguiente pago, o con una recarga o un regalo desde `/admin`.

Código: `src/lib/plan.ts` (reglas puras), `src/lib/credits.ts` (saldo, cobro, claves), `src/lib/billing.ts` (pagos).

## Próximamente: respuestas automáticas

Objetivo: conectar el contenido con la venta. Alguien pregunta el precio en un video → la IA responde, detecta el interés, ayuda a reservar y, si no reserva, hace un seguimiento autorizado. Requisitos para cuando se construya:

- Responder solo con información aprobada por el negocio; nunca inventar precios, promociones ni disponibilidad. Si no la tiene, pasa la conversación a una persona.
- Seguimiento solo con consentimiento registrado, y con forma de darse de baja.
- Protección de datos de los clientes finales: guardar lo mínimo, permitir borrarlo y cubrirlo en la política de privacidad.

Responder comentarios y mensajes de los videos, descontando créditos. **No está desarrollado.** Costo estimado por respuesta (2.500 tokens de entrada, 450 de salida):

| Modelo | Entrada / salida por millón | 1.000 respuestas |
|---|---|---|
| Claude Haiku 5.5 | $0,10 / $0,50 | $0,48 |
| OpenAI GPT-6 Luna | $0,10 / $0,50 | $0,48 |
| OpenAI GPT-5.4 mini | $0,75 / $4,50 | $3,90 |
| Claude Sonnet 5.5 | $2 / $10 | $9,50 |

Haiku y Luna empatan en precio: se elige **Claude Haiku 5.5**, que ya está integrado. Cobrando 1 crédito por respuesta (100 respuestas por dólar), el costo real es ≈ 5% de ese crédito. Precios de lista de diciembre de 2026.
