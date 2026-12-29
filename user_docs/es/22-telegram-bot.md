# Bot de Telegram

> Gestiona tus finanzas directamente desde Telegram. Chatea con la IA, anade gastos por comando, escanea recibos y usa mensajes de voz — todo sin abrir la aplicacion.

## Vista general

El **Bot de Telegram** te permite interactuar con tu Asistente de presupuesto IA directamente desde Telegram. Vincula tu cuenta una vez y podras registrar gastos, hacer preguntas financieras y gestionar presupuestos — directamente desde tu mensajero.

## Vincular tu cuenta

1. Abre la aplicacion y ve a **Configuracion**
2. Toca **Bot de Telegram** en la seccion Integraciones
3. Toca **Generar codigo** — aparece un codigo de 8 caracteres (valido por 10 minutos)
4. Abre Telegram y busca el bot
5. Envia `/link CODIGO` (por ejemplo, `/link A3F2B1`)
6. Veras una confirmacion: "Cuenta vinculada exitosamente!"

> **Nota:** Cada cuenta de Telegram solo puede vincularse a una cuenta de la aplicacion. Vincular nuevamente reemplaza la conexion anterior.

## Comandos del bot

| Comando | Descripcion |
|---|---|
| `/start` | Mensaje de bienvenida e instrucciones de configuracion |
| `/link CODIGO` | Vincular tu Telegram a la aplicacion |
| `/expense CANTIDAD DESC` | Anadir un gasto rapidamente (por ejemplo, `/expense 50 almuerzo`) |
| `/income CANTIDAD DESC` | Anadir un ingreso rapidamente (por ejemplo, `/income 3000 salario`) |
| `/category [TIPO] NOMBRE` | Crear una categoria (por ejemplo, `/category expense Comida`) |
| `/categories` | Listar y eliminar categorias |
| `/categorize` | Clasificar tus gastos sin categoria, un grupo a la vez |
| `/usage` | Ver uso de AI, límites y desglose |
| `/account` | Cambiar entre tus cuentas |
| `/newchat` | Iniciar una nueva conversacion con la IA |
| `/unlink` | Desvincular Telegram de tu cuenta |
| `/help` | Mostrar todos los comandos disponibles |

## Chat IA en Telegram

Envia cualquier mensaje de texto al bot y sera procesado por el asistente de IA — el mismo disponible en la pestana Chat IA de la aplicacion.

**Ejemplos:**
- "En que gaste mas este mes?"
- "Muestra mis gastos de la semana pasada"
- "Anadir gasto 500₴ para comestibles"
- "Cual es el estado de mi presupuesto?"

La IA soporta todas las funciones del chat en la aplicacion: comandos en lenguaje natural, confirmacion de acciones, desglose por categorias y analisis de presupuesto.

## Deteccion automatica de cuenta

Si tienes varias cuentas (por ejemplo, "Personal" y "Familiar"), la IA detecta automaticamente cuando mencionas el nombre de una cuenta en tu mensaje y consulta la cuenta correcta.

**Ejemplos:**
- "Muestra mis gastos en la cuenta Familiar" — consulta la cuenta Familiar
- "Cuanto gaste en comida?" — consulta la cuenta predeterminada
- "Anadir gasto 100₴ para comestibles a Familiar" — crea el gasto en la cuenta Familiar

> **Nota:** Esto no cambia permanentemente tu cuenta predeterminada. Usa `/account` para cambiarla.

## Mensajes de voz

1. Graba un mensaje de voz en Telegram
2. Envialo al bot
3. El bot transcribe tu voz y lo procesa como un mensaje de chat IA

Los mensajes de voz soportan los mismos comandos y preguntas que los mensajes de texto.

## Escaneo de recibos

1. Toma una foto de un recibo
2. Envia la foto al bot
3. El bot lo escanea usando OCR y muestra un resumen
4. Si la fecha es incorrecta, toca **Cambiar fecha** y envía la fecha correcta (DD.MM.AAAA)
5. Toca **Confirmar** para anadir el gasto, o **Cancelar** para rechazar

También puedes enviar imágenes de recibos como documentos (PDF o imágenes). Los recibos PDF se guardan y se pueden ver en la app.

**Facturas de suministros y calendarios de pago.** Envía la factura en PDF o como foto; no hace falta escribir nada. Para electricidad, gas, agua o calefacción, el bot lee también el consumo y el periodo, los muestra en la tarjeta y los guarda con el gasto. Si envías la tabla de pagos futuros de un proveedor, el bot muestra las fechas y los importes y ofrece **Crear plan de pago** en lugar de un gasto. Las fechas pasadas se consideran ya pagadas. Leer un documento así cuesta una solicitud de IA más. No funciona en cuentas con cifrado. Si la factura ya está registrada como gasto por el mismo importe, el bot ofrece añadirle el consumo y el archivo, para que no cuente dos veces.

**Una factura que aún no has pagado.** Si el vencimiento está por llegar, el bot ofrece **Programar el pago**. No cuenta como gasto, pero se tiene en cuenta en el presupuesto y la previsión, y recibirás avisos. Cuando pagues, márcalo como pagado en la app, en **Suministros**: se creará el gasto con el consumo y el archivo. Si ya has pagado, toca **Ya pagada: añadir gasto**.

## Cambiar de cuenta

Si tienes varias cuentas:

1. Envia `/account`
2. El bot muestra todas tus cuentas con botones en linea
3. Toca la cuenta a la que quieres cambiar
4. La cuenta activa esta marcada con una palomita

Todos los comandos y consultas de IA posteriores usaran la cuenta seleccionada hasta que cambies de nuevo.

El bot escribe en su propia cuenta activa, no en la que tienes abierta en la app: cambiar de cuenta en la app no la cambia. Para que siempre sepas adónde va un registro, cada gasto, ingreso o recibo que el bot propone o guarda termina con una línea como «💼 Cuenta: Familia · cambiar: /account» (solo si tienes más de una cuenta), y `/account` indica primero la cuenta de los nuevos registros. Una cuenta nombrada en tu mensaje solo se usa si su nombre aparece como palabra completa, y la línea lo indica. `/account` también está en el botón **Menú** del bot.

## Soporte de monedas

El bot reconoce simbolos y codigos de moneda en los comandos:

| Simbolo | Moneda |
|---|---|
| ₴ | UAH |
| $ | USD |
| € | EUR |
| zł | PLN |
| £ | GBP |
| ₽ | RUB |

**Ejemplos:** `/expense 50$ almuerzo`, `/expense 100₴ comestibles`, `/expense 30 EUR taxi`

## Preguntas frecuentes

- **P: Puedo usar el bot sin vincular?**
  **R:** No, primero necesitas vincular tu cuenta de Telegram usando un codigo de la aplicacion.

- **P: Funciona el bot en chats grupales?**
  **R:** El bot esta disenado solo para conversaciones privadas (1:1).

- **P: Que cuenta usa el bot?**
  **R:** El bot usa tu cuenta predeterminada (establecida durante la vinculacion o via `/account`). Tambien puedes mencionar el nombre de una cuenta en tu mensaje, y la IA usara automaticamente esa cuenta para la consulta.

- **P: Puedo vincular multiples cuentas de Telegram?**
  **R:** No, cada usuario de la aplicacion puede tener una cuenta de Telegram vinculada, y cada cuenta de Telegram puede vincularse a un usuario.

- **P: Los mensajes del bot cuentan contra mi limite de solicitudes IA?**
  **R:** Sí. Chat AI cuesta 1 solicitud por mensaje, mensajes de voz 2 solicitudes (transcripción + procesamiento AI), fotos de recibos 2 solicitudes. Usa `/usage` para verificar. Al alcanzar el límite, el bot te notificará.

- **P: ¿En qué idioma responde el bot?**
  **R:** El bot responde en el mismo idioma configurado en la app (Configuración > Apariencia). Todos los mensajes del sistema están localizados.

---

*Ver tambien: [Chat IA](./07-ai-chat.md) | [Cuentas](./09-accounts.md) | [Configuracion](./11-settings.md)*
