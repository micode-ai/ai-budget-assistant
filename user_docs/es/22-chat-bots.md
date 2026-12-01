# Chatbots — Telegram, WhatsApp y Slack

> Gestiona tus finanzas directamente desde Telegram, WhatsApp o Slack. Chatea con IA, añade gastos, escanea recibos y envía mensajes de voz — sin abrir la app.

## Resumen

Conecta tu cuenta a **Telegram**, **WhatsApp**, **Slack** o cualquier combinación a la vez. Los tres bots ofrecen funciones idénticas — usa el mensajero que prefieras.

Para conectar: **Ajustes → Chatbots**.

## Vincular tu cuenta

### Telegram
1. Toca **Conectar Telegram** — aparece un código de 8 caracteres (válido 10 minutos)
2. Abre Telegram y busca el bot
3. Envía `/link TU_CÓDIGO` (ej. `/link A3F2B1`)
4. Verás «¡Cuenta vinculada con éxito!»

### WhatsApp
1. Toca **Conectar WhatsApp** — aparece el código y un QR
2. Toca **Abrir WhatsApp** (el mensaje está prellenado) o escanea el QR
3. Envía `link TU_CÓDIGO` al bot
4. Verás «¡Cuenta vinculada con éxito!»

### Slack
1. Toca **Conectar Slack** — aparece un código de 8 caracteres (válido 10 minutos)
2. Abre Slack, encuentra la app **AI Budget Assistant** y abre un mensaje directo con ella
3. Envía `link TU_CÓDIGO` (ej. `link A3F2B1`)
4. Verás «¡Cuenta vinculada con éxito!»

> Telegram, WhatsApp y Slack pueden estar todos conectados simultáneamente a la misma cuenta.

## Qué puedes hacer

- **Añadir gastos e ingresos**: escribe de forma natural o usa comandos
- **Chat con IA**: haz cualquier pregunta financiera — la misma IA que en la app
- **Mensajes de voz**: habla tu gasto o pregunta (2 solicitudes IA por mensaje)
- **Fotos de recibos**: envía una foto para escanear automáticamente (2 solicitudes IA)
- **Consultar uso de IA**: `/usage`
- **Cambiar cuenta**: `/account`

## Comandos

| Comando | Qué hace |
|---|---|
| `/link CÓDIGO` | Vincular el mensajero a la app |
| `/expense 50 almuerzo` | Añadir un gasto |
| `/group 120 pizza` | Añadir un gasto a un grupo compartido |
| `/income 3000 salario` | Añadir un ingreso |
| `/usage` | Ver uso de IA |
| `/account` | Cambiar cuenta activa |
| `/newchat` | Iniciar nueva conversación con IA |
| `/unlink` | Desconectar el bot |
| `/help` | Mostrar todos los comandos |

> En **WhatsApp** y **Slack** los comandos funcionan con o sin `/`. También puedes escribir solo un importe y descripción: `50 almuerzo`.

## Añadir un gasto a un grupo compartido

Envía `/group 120 pizza` para añadir un gasto a uno de tus grupos compartidos (en WhatsApp y Slack también vale `group 120 pizza`). Si estás en varios grupos, el bot te pregunta a cuál: elígelo de la lista. Después revisa la tarjeta (grupo, importe, descripción, *pagado por ti*, *a partes iguales*) y toca **Confirmar**, o **Cancelar** para no añadir nada. Tú siempre eres quien paga y el gasto siempre se divide a partes iguales entre todos los miembros; si pagó otra persona o quieres otro reparto, añádelo en la app. Para indicar otra moneda, escríbela tras el importe (`/group 25 EUR taxi`): el gasto se convierte a la moneda del grupo al tipo de hoy y, si no hay tipo disponible, el bot te lo dice y no añade nada. Los grupos archivados no aparecen y esto no consume solicitudes de IA.

## Escaneo de recibos

1. Saca una foto del recibo y envíala al bot
2. El bot extrae importe, fecha y comercio
3. Si la fecha es incorrecta — envía la correcta en formato `DD.MM.AAAA`
4. Confirma o cancela

### Corregir las líneas escaneadas

El OCR a veces lee mal un precio, inventa una línea o se salta otra. Toca **✏️ Líneas** (en WhatsApp: **✏️ Editar → Líneas**) y envía una corrección por mensaje:

| Mensaje | Qué hace |
|---|---|
| `3 = 14,69` | fija el precio de la línea 3 |
| `3: Pan de centeno` | renombra la línea 3 |
| `3 -` | borra la línea 3 |
| `+ Pan 5,99` | añade una línea |
| `= 233,98` | corrige el total del recibo |

Sirven tanto `14,69` como `14.69`. Tras cada corrección el bot reenvía la lista numerada y una línea `Líneas: … · total del recibo: …`; si esas dos cifras no coinciden, algo del recibo sigue mal leído. El reparto por categorías se recalcula a partir de las líneas corregidas, así que corrige también el total cuando cambies un precio.

Cuando termines, toca **Añadir gasto**: nada se guarda hasta entonces, y cancelar descarta todas las correcciones. Aquí solo se pueden corregir las líneas y el total; para cambiar la categoría de una línea, abre el gasto en la aplicación.

### Tique de gasolinera → registro de combustible

Si el recibo escaneado es de una gasolinera y los litros y el precio por litro se leyeron con claridad, el bot ofrece **⛽ Añadir al registro (tu coche)** justo después de guardar el gasto (en WhatsApp el botón dice **⛽ Al registro** y el coche aparece en el mensaje). Púlsalo y escribe el cuentakilómetros en km, por ejemplo `123456`; el repostaje se registra como depósito lleno para ese coche. El coche se elige igual que en la app: tu único coche, si no el último al que registraste un repostaje, si no el único coche con ese combustible; si aún no está claro, no aparece el botón. Pulsa **Omitir** para dejar el gasto sin repostaje; cualquier otro mensaje va al chat como siempre. Los lectores no pueden registrar repostajes.

## Coste de solicitudes IA

| Acción | Solicitudes IA |
|---|---|
| Mensaje de texto / chat IA | 1 |
| Mensaje de voz | 2 |
| Foto de recibo | 2 |

## Gráficos

Pídele al bot una imagen de tus gastos. Envía `/stats` en Telegram (o `stats` en WhatsApp y en un mensaje directo de Slack), elige un gráfico y luego un periodo.

| Gráfico | Plan |
|---|---|
| Gastos en un periodo | Gratis |
| Por categoría | Gratis |
| Mes frente a mes | Pro |
| Presupuestos | Pro |
| Seguro para gastar | Pro |
| Ingresos y gastos (6 meses) | Pro |
| Top comercios | Pro |
| Calendario de gastos (un mes por días) | Pro |
| Tendencias por categoría (6 meses) | Pro |
| Próximos cargos (30 días) | Pro |
| Por miembro (cuentas compartidas) | Pro |
| Metas y deudas | Pro |

El selector de gráficos está agrupado: **Gastos**, **Presupuesto** y **Familia y metas**. Bajo un gráfico ves los gráficos de su grupo y tres botones de grupo; toca un grupo para cambiar — el gráfico sigue en pantalla y el período sigue seleccionado.

Notas: el calendario de gastos muestra un mes (este o el pasado), los días futuros quedan vacíos. Las tendencias por categoría, los próximos cargos y las metas y deudas ignoran el período. «Por miembro» solo funciona en cuentas compartidas, de empresa y de viaje con al menos dos miembros. Con el nivel de cifrado medio, las tendencias por categoría, los próximos cargos y las metas y deudas tampoco están disponibles.

**Periodos:** esta semana, este mes, el mes pasado, los últimos 3 meses. Un rango de fechas personalizado es una función Pro: pídelo en el chat, p. ej. «muéstrame mis gastos del 1 al 20 de octubre».

**Pídelo en el chat:** también puedes escribir «muéstrame en qué se fue mi dinero este mes»: el bot responde y envía el gráfico después de su respuesta.

**Cualquier gráfico por pregunta:** pide un gráfico de un proyecto, una categoría, una tienda o una palabra («café por semanas como línea») o de tus ingresos, y el bot lo envía como imagen. Solo son gratis los gastos por categoría de esta semana o este mes; el resto es Pro.

**Cifrado:** con el nivel de cifrado más alto no hay gráficos, y con el nivel intermedio no están los de categorías, presupuestos ni top comercios (los nombres están cifrados).

Las cifras salen de tus propios datos, nunca de la IA. Si no hay datos para el periodo, el bot lo dice en lugar de dibujar un gráfico vacío. En Slack los gráficos solo funcionan en mensajes directos. Puedes pedir hasta 10 gráficos cada 10 minutos.

## Preguntas frecuentes

**P: ¿Puedo conectar Telegram, WhatsApp y Slack?**
Sí — son enlaces independientes y todos funcionan simultáneamente.

---

*Ver también: [Chat IA](./07-ai-chat.md) | [Cuentas](./09-accounts.md) | [Ajustes](./11-settings.md)*
