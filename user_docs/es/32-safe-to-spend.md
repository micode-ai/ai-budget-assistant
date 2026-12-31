# Planificación — Gasto seguro, asequibilidad y captura automática

> Tres herramientas que trabajan juntas para que gastes con confianza: un número de presupuesto diario en vivo, una pregunta de chat "¿Puedo permitirme esto?" y captura automática de gastos desde notificaciones bancarias (solo Android).

## Gasto seguro hoy

El héroe de la pantalla de inicio muestra un número de **Gasto seguro** — el importe que puedes gastar hoy y aún cubrir todas tus obligaciones conocidas antes de fin de mes.

### Qué incluye

El número se calcula a partir de:
- **Saldo de cartera** — tus saldos actuales en todas las divisas, convertidos a tu moneda de visualización.
- **Suscripciones próximas** — suscripciones activas que se renuevan antes de fin de mes (del Gestor de suscripciones).
- **Gastos recurrentes próximos** — gastos con repetición semanal, mensual o anual que vencen antes de fin de mes.
- **Aportaciones a objetivos** — el importe diario necesario para mantener tus objetivos de ahorro en marcha.
- **Ingresos esperados** — si la app detecta un ingreso mensual regular (mismo importe, intervalo de ~30 días, al menos dos veces en los últimos 90 días), lo añade como ingreso esperado y usa la próxima fecha de cobro como horizonte.

Si tu cuenta tiene un **Mes financiero** (por ejemplo, desde el día de cobro, el 10), «fin de mes» significa el final de ese periodo —el día 9—, no el final del mes natural.

Si nunca configuraste el saldo de tu billetera (sin saldo inicial ni corrección), la billetera solo conoce lo que registraste, contado desde cero. Disponible para gastar y el pronóstico **Próximos 30 días** lo indican y ofrecen **Establecer saldo**: introduce lo que realmente tienes y ambas cifras partirán de dinero real. En la pantalla de inicio, la propia cifra lleva la marca **Desde cero · saldo sin establecer**, para que lo veas sin abrir el desglose.

### Fórmula

```
Gasto seguro = (Saldo + Ingresos esperados − Obligaciones) ÷ Días restantes
```

El resultado se limita a cero — nunca verás un número negativo. Si las obligaciones superan tu saldo, el número muestra 0 con una nota explicativa.

### Desglose

Toca el número para abrir una hoja de desglose que muestra cada componente: saldo de cartera, ingresos esperados, suscripciones próximas, gastos recurrentes y aportaciones a objetivos. Todos los importes están en tu moneda de visualización; aparece una nota si alguna conversión usó un tipo de cambio aproximado.

### Widget

El Gasto seguro está disponible como widget de pantalla de inicio. Puedes mostrarlo u ocultarlo en **Ajustes → Widgets**.

## ¿Puedo permitirme esto? (Oráculo de asequibilidad)

Haz al chat de IA preguntas como "¿Puedo permitirme un vuelo de 200 €?" o "¿Puedo comprar un portátil nuevo por 3500 zł?". El chat usa el mismo motor que el Gasto seguro para dar una respuesta determinista de sí o no — la IA solo narra el veredicto, nunca adivina.

Respuestas posibles:
- **Sí** — el importe está dentro del presupuesto seguro de hoy.
- **Sí, pero justo** — cabe en tu saldo disponible pero usa la mayor parte.
- **No** — supera tus fondos disponibles.
- **Sí, pero retrasa un objetivo** — asequible, pero tu objetivo de ahorro "X" se retrasa aproximadamente N días.
- **Espera hasta el día de cobro** — asequible después de que llegue tu próximo ingreso esperado (se muestra la fecha sugerida).

## Lista de deseos con tiempo de espera

¿Quieres algo pero no estás seguro? Ponlo en la **Lista de deseos** y date tiempo antes de comprar. Se abre en la pestaña **Análisis**, en la fila de herramientas junto al Simulador de escenarios.

1. Toca **Añadir deseo** e introduce qué quieres, su precio y la moneda.
2. Elige una espera: **24 horas**, **7 días**, **30 días** o **Personalizada** (1–365 días) y toca **Empezar la espera**.
3. Mientras espera, el elemento muestra el tiempo restante y una nota neutral del motor de Gasto seguro, por ejemplo «Cabe en lo que puedes gastar hoy con seguridad» o «Es más de lo que queda este mes». La nota solo informa; la decisión es tuya.
4. Cuando termina la espera recibes una notificación y el elemento pasa a **Listo para decidir**. Toca **Comprar** para abrir el formulario de gasto habitual ya rellenado (no se registra nada hasta que lo guardes), o **Descartar** si ya no lo quieres.

**Ahorrado por esperar** suma los precios de lo que descartaste, por separado para cada moneda. Es una estimación —quizá nunca lo habrías comprado—, no dinero que se haya movido a ningún sitio. **Eliminar** quita un deseo sin contarlo.

La lista de deseos es personal: en una cuenta compartida los demás miembros no ven tus deseos. Los lectores no pueden añadir ni cambiar deseos.

## Captura automática Android

En Android, la app puede crear automáticamente un gasto a partir de las notificaciones push de tu banco — para que no te pierdas ninguna transacción aunque no estés en la app.

### Cómo activarlo

1. Ve a **Ajustes → Importar transacciones → Captura automática (Android)**.
2. Lee la nota de privacidad y toca **Activar**.
3. La app abre los ajustes de acceso a notificaciones del sistema. Busca **AI Budget Assistant** en la lista y actívalo.
4. Regresa a la app — el estado muestra **Permiso concedido**.

### Privacidad

El texto de las notificaciones se procesa **solo en tu dispositivo**. El nombre del comercio, el importe y la divisa se extraen localmente; solo el gasto resultante se sincroniza con el servidor — el texto bruto de la notificación nunca se envía a ningún sitio.

### Bancos compatibles (Europa)

La captura automática funciona con notificaciones de los principales bancos minoristas de toda Europa. Países compatibles: Polonia (PKO BP, mBank, Pekao, ING, Millennium, Santander, Alior, BNP Paribas, Crédit Agricole, Nest Bank), Alemania/Austria (Deutsche Bank, Commerzbank, DKB, ING-DiBa, Sparkasse, George/Erste), Francia (BNP Paribas, Crédit Agricole, Boursorama, Société Générale), España (BBVA, Santander, CaixaBank, Bankinter), Países Bajos (ING, Rabobank, ABN AMRO, bunq), Ucrania (PrivatBank, monobank, Oschadbank) y Rusia (Sberbank, Tinkoff, Alfa-Bank). Los neobанcos Revolut y N26 también son compatibles. La lista completa de apps compatibles se muestra en la pantalla de Captura automática.

**Nota sobre categorías:** Para bancos fuera de Polonia, es posible que no se sugiera una categoría automáticamente. El gasto se registrará sin categoría y podrás corregirlo manualmente — la app aprende de tus correcciones.

### Deduplicación y conciliación entre fuentes

Si una notificación se entrega más de una vez, o si también importas la misma transacción desde un CSV bancario, la app deduplica automáticamente. Cada notificación capturada recibe una huella única; los duplicados se descartan silenciosamente.

La app también concilia las notificaciones capturadas con los gastos añadidos por otras vías:

- **Misma divisa:** si más tarde registras el mismo pago manualmente o mediante un bot, la app conserva automáticamente el registro más completo y elimina el borrador de notificación. No se requiere ninguna acción.
- **Escaneo de recibo:** si escaneas el recibo de un pago que la app ya capturó de una notificación bancaria (mismo importe, en el plazo de un día), verás una sugerencia de fusión en el feed de alertas — aunque el banco y el recibo nombren la tienda de forma distinta ("ZABKA Z5712" frente a "Żabka"). Tócala para fusionar: los artículos y la foto del recibo pasan al registro que se conserva.
- **Notificación después del recibo:** si la notificación del banco llega cuando ya has guardado la compra, y coinciden la tienda, el importe y la moneda (en el plazo de un día), la app la une a tu registro por sí sola. Una segunda compra real del mismo importe se conserva. Si la tienda tiene otro nombre, verás una sugerencia de fusión.
- **Divisa diferente:** a veces el mismo pago aparece en dos divisas — por ejemplo, una tarjeta cobrada en euros mientras la notificación bancaria muestra el importe en eslotis. La app no puede fusionarlos automáticamente (los importes difieren), por lo que muestra una sugerencia en el feed de alertas. Toca la alerta para abrir la pantalla de fusión, elige qué registro conservar y confirma. También puedes fusionar directamente desde la vista previa de importación si ves la marca "Puede que ya exista en otra divisa" en una fila.

### Revisar capturas

La aplicación te avisa de cada pago que registra. Si está abierta, aparece abajo el mensaje **Pago registrado**; si está en segundo plano, recibes una notificación silenciosa (si la aplicación tiene permitidas las notificaciones; si no, el mensaje espera a que la abras). Tócalo para abrir el gasto y comprobar o corregir el importe, el comercio y la categoría.

### Solo Android

La captura automática es una función de Android. En iOS y web, esta sección no aparece. Una alternativa para iOS es escanear una foto de recibo a través de la función de captura de recibos existente.
