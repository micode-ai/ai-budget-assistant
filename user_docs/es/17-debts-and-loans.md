# Deudas y Prestamos

> Registra el dinero que prestas y pides prestado. Ve quien te debe y a quien debes, registra pagos y controla las fechas de vencimiento — todo integrado con tus gastos e ingresos.

## Descripcion general

La funcion «Deudas y Prestamos» te permite rastrear dos tipos de obligaciones financieras:

![Pantalla de Deudas y Préstamos con dinero prestado y tomado en préstamo](../img/debts.jpg)

- **Dinero prestado** — dinero que le diste a alguien (registrado como gasto con marca de deuda)
- **Dinero tomado en prestamo** — dinero que alguien te dio (registrado como ingreso con marca de deuda)

Los reembolsos funcionan de la misma manera:
- Cuando alguien **te devuelve** dinero — se registra como ingreso vinculado al gasto de deuda original
- Cuando **tu devuelves** dinero — se registra como gasto vinculado al ingreso de deuda original

El estado de la deuda se calcula automaticamente:
- **Activa** — queda un saldo pendiente
- **Pagada** — la deuda se ha reembolsado completamente
- **Vencida** — la fecha de vencimiento ha pasado y el saldo sigue pendiente

## Crear una deuda

La forma mas rapida de agregar una deuda es desde la pantalla **Deudas y Prestamos**:

1. Abre la pantalla **Deudas y Prestamos** (desde el widget del Panel o Ajustes)
2. Toca el boton **+** en la esquina inferior derecha
3. Elige **Prestar dinero** o **Pedir prestado**
4. Completa el monto, descripcion, nombre del contacto y fecha de vencimiento opcional
5. Toca **Guardar**

Tambien puedes crear deudas manualmente desde los formularios de gastos o ingresos (ver abajo).

## Prestar dinero

### Paso a paso

1. Ve a **Transacciones** y toca el boton **+**
2. Selecciona **Entrada manual**
3. Ingresa el **monto** que estas prestando
4. Ingresa una **descripcion** (ej. «Prestamo a Juan»)
5. Activa el interruptor **Preste dinero**
6. Ingresa el **nombre del contacto** — a quien le prestas
7. Opcionalmente establece una **fecha de vencimiento** — cuando esperas el reembolso
8. Toca **Guardar gasto**

El gasto se marcara como deuda y aparecera en la pantalla de Deudas y Prestamos.

> **Nota:** El monto afecta tu saldo como un gasto regular (dinero que sale).

## Pedir prestado

### Paso a paso

1. Ve a **Transacciones**, cambia a la pestana **Ingresos** y toca **+**
2. Ingresa el **monto** que estas pidiendo prestado
3. Ingresa una **descripcion** (ej. «Prestamo de Maria»)
4. Activa el interruptor **Pedi prestado**
5. Ingresa el **nombre del contacto** — a quien le pides prestado
6. Opcionalmente establece una **fecha de vencimiento** — cuando debes devolver
7. Toca **Guardar ingreso**

El ingreso se marcara como deuda y aparecera en la pantalla de Deudas y Prestamos.

> **Nota:** El monto afecta tu saldo como ingreso regular (dinero que entra).

## Registrar un reembolso

### Cuando alguien te devuelve dinero (por dinero prestado)

1. Abre el **gasto** original (el prestamo que diste)
2. Toca **Registrar reembolso**
3. Seras redirigido a un formulario de nuevo ingreso prellenado con el nombre del contacto y la moneda
4. Ingresa el **monto del reembolso** (puede ser parcial)
5. Toca **Guardar ingreso**

### Cuando tu devuelves dinero (por dinero tomado en prestamo)

1. Abre el **ingreso** original (el prestamo que recibiste)
2. Toca **Registrar reembolso**
3. Seras redirigido a un formulario de nuevo gasto prellenado con el nombre del contacto y la moneda
4. Ingresa el **monto del reembolso** (puede ser parcial)
5. Toca **Guardar gasto**

> **Consejo:** Puedes registrar multiples reembolsos parciales. El saldo restante se actualiza automaticamente.

## Pantalla de Deudas y Prestamos

Accede a la pantalla de Deudas y Prestamos desde **Ajustes > Deudas y Prestamos** o tocando el widget de deudas en el Panel.

### Tarjetas de resumen

En la parte superior de la pantalla, dos tarjetas muestran:
- **Te deben** — monto total pendiente que te deben (verde)
- **Debes** — monto total pendiente que debes (rojo)

Los montos se convierten automaticamente a tu moneda base usando tasas de cambio actuales.

### Pestanas

Cambia entre dos vistas:
- **Dinero prestado** — deudas donde prestaste dinero a otros
- **Dinero tomado** — deudas donde pediste dinero prestado

### Filtros

Filtra deudas por estado:
- **Todas** — mostrar todas las deudas
- **Activas** — solo deudas con saldo pendiente
- **Vencidas** — solo deudas con fecha vencida
- **Pagadas** — solo deudas completamente reembolsadas

### Tarjeta de deuda

Cada deuda muestra:
- **Nombre del contacto** — con quien esta la deuda
- **Descripcion** — motivo de la deuda
- **Distintivo de estado** — Activa (azul), Vencida (rojo) o Pagada (verde)
- **Monto original** — el monto inicial de la deuda en moneda original
- **Monto restante** — cuanto falta por pagar
- **Barra de progreso** — indicador visual del progreso de reembolso (porcentaje)
- **Fecha de vencimiento** — cuando vence la deuda (si se establecio)

Toca una tarjeta de deuda para ver los detalles completos del gasto o ingreso y registrar reembolsos.

## Planes a plazos (BNPL)

Una compra que pagas en partes — Klarna, PayPo, una financiación al 0 % — se puede registrar como **plan a plazos**. La tarjeta **Planes a plazos** está en la pantalla Deudas y Préstamos, debajo de las tarjetas de resumen.

1. Toca **Añadir plan** en la tarjeta (o **+** → **Plan a plazos**)
2. Introduce el comercio o nombre, el importe total, la moneda y el número de pagos
3. Elige cada cuánto pagas (cada N meses o semanas) y la fecha del primer pago
4. Si quieres, elige una categoría y toca **Crear plan**

Al crear el plan no se registra nada. Cada fila muestra cuántos pagos están hechos, el importe y la fecha del siguiente y lo que queda; la cabecera de la tarjeta muestra lo que vence en los próximos 30 días.

Abre un plan para ver su calendario completo. **Pagar el siguiente plazo** marca el siguiente pago como pagado y lo registra como gasto con fecha de hoy, en la categoría del plan. **Cancelar plan** omite los pagos pendientes; los gastos ya registrados se mantienen. Los lectores de una cuenta compartida ven los planes pero no pueden cambiarlos. Los plazos reciben los mismos recordatorios que las deudas — 3 días antes y el día después del vencimiento — y al tocar uno se abre el plan. En el ordenador, el plan y el formulario se abren en un diálogo sobre la pantalla de deudas.

**Corregir un error.** **Deshacer** en la última cuota pagada la deja pendiente y elimina el gasto que registró; si cambiaste ese gasto después, eliges si conservarlo. **Editar plan** cambia el nombre, la categoría y las fechas e importes de las cuotas pendientes; el total del plan sigue a los importes y las cuotas pagadas quedan bloqueadas. Al eliminar un gasto registrado por una cuota, la app pregunta si reabrirla; también puedes hacerlo más tarde desde el plan.

**Liquidación anticipada.** Si pagaste las cuotas restantes en una sola transferencia, abre el plan y toca **Liquidar el resto**. El importe empieza con lo que queda; cámbialo si hubo descuento o comisión, revisa la fecha y toca **Registrar liquidación**. Se registra un solo gasto, todas las cuotas pendientes pasan a pagadas y el plan se cierra, así que los recordatorios terminan. Si ya hay un gasto registrado por ese importe (por ejemplo, una transferencia importada), selecciónalo y toca **Vincular y cerrar el plan**, y nada se registra dos veces. **Deshacer** en la última cuota de la liquidación las reabre todas; un gasto vinculado se conserva. Solo se puede liquidar todo el resto a la vez.

## Préstamos bancarios e hipotecas

Una hipoteca, un préstamo de coche o personal tiene su propia pantalla, **Préstamos e hipotecas**: desde el botón de la pantalla de deudas y préstamos o desde **Todas las funciones**.

1. Toca **Añadir préstamo**
2. Introduce nombre, importe, moneda, interés anual, plazo en meses, fecha de desembolso y día de pago
3. Opcionalmente, el **texto del pago en el banco**: los gastos cuyo comercio o descripción lo contenga marcan las cuotas como pagadas

Verás lo pendiente, la parte amortizada, los intereses pagados, la próxima cuota, la fecha de fin y el cuadro completo. Introduce un **pago extra cada mes** para ver cuánto antes terminaría y cuántos intereses ahorrarías.

**Si cambia tu tipo de interés**, abre el préstamo y en **Cambios de tipo** introduce el nuevo tipo y la fecha desde la que se aplica, elige si el banco mantiene el plazo o la cuota y toca **Ha cambiado el tipo**. Las cuotas hasta esa fecha no cambian; la primera posterior usa el nuevo tipo. Verás cómo han cambiado la cuota o la fecha final. El tipo del formulario es el inicial: si ya lo sustituiste por el nuevo, restaura antes el original.

**Cuando amortices**, abre el préstamo y, en **Amortizaciones anticipadas**, introduce el importe y la fecha, elige **Acortar el plazo** o **Reducir la cuota** y pulsa **He amortizado**. El cuadro se recalcula desde esa fecha y cada entrada muestra los intereses y meses ahorrados. Si hay un gasto con el mismo importe, puedes vincularlo; no marcará ninguna cuota como pagada.

El cuadro es una estimación para cuotas constantes pagadas a tiempo. Si las cifras del banco difieren, usa **Ajustar al saldo del banco**: introduce el saldo del banco y el resto se recalcula. Los préstamos necesitan conexión. Añadir uno no registra ningún gasto.

## Notificaciones push

Si una deuda tiene una fecha de vencimiento, la app envía notificaciones push automáticas:

- **3 días antes del vencimiento** — recordatorio: "Deuda en 3 días: Juan"
- **Al día siguiente del vencimiento** — alerta de vencimiento: "Deuda vencida: Juan"
- **7 y 30 días después del vencimiento** — un nuevo recordatorio si aún queda dinero pendiente. Después del segundo, la app deja de avisar.

En la pantalla de deudas, **Recordármelo más tarde** en una deuda vencida la silencia 3 días, una semana o un mes; ese día recibirás un recordatorio. **Desactivar recordatorios** silencia una deuda hasta que vuelvas a activarlos. Mientras la pausa por ausencia está activa, se omiten las repeticiones de 7 y 30 días. Ambos ajustes necesitan conexión a internet.

Las notificaciones se envían al propietario de la deuda (quien la registró), no a la contraparte.

Para habilitar o deshabilitar los recordatorios, ve a **Configuración → Notificaciones → Recordatorios de deudas**.

## Widget en el panel

El widget de Deudas y Prestamos siempre es visible en el Panel (cuando esta habilitado en los ajustes de widgets):

- **Cuando tienes deudas:** muestra los totales «Te deben» y «Debes», ademas de un boton **+** para navegar rapidamente a la pantalla de Deudas y Prestamos
- **Cuando no tienes deudas:** muestra un estado vacio con un boton **Agregar deuda** para comenzar

Toca el widget para ir directamente a la pantalla de Deudas y Prestamos.

## Soporte multidivisa

Las deudas pueden estar en cualquier moneda compatible. Los totales en el Panel y la pantalla de Deudas se convierten automaticamente a tu moneda base con tasas de cambio en tiempo real. Las tarjetas individuales siempre muestran montos en la moneda original.

## Preguntas frecuentes

- **P: ¿Puedo prestar dinero en una moneda y recibir el reembolso en otra?**
  **R:** Los reembolsos se registran en la misma moneda que la deuda original para garantizar un seguimiento preciso.

- **P: ¿Prestar dinero afecta mi presupuesto?**
  **R:** Si, prestar se registra como gasto y pedir prestado como ingreso. Afectan tu saldo y seguimiento de presupuesto como cualquier otra transaccion.

- **P: ¿Puedo editar una deuda despues de crearla?**
  **R:** Si, toca la deuda para ver sus detalles y usa el boton Editar. Puedes cambiar la descripcion, nombre del contacto y fecha de vencimiento.

- **P: ¿Que pasa cuando una deuda se paga completamente?**
  **R:** El estado cambia automaticamente a «Pagada» y la barra de progreso muestra 100%. La deuda permanece en tu historial como referencia.

- **P: ¿Como elimino una deuda?**
  **R:** Abre los detalles de la deuda y toca Eliminar. Ten en cuenta que esto tambien elimina la entrada de gasto o ingreso asociada.

---

*Ver tambien: [Gastos e Ingresos](./03-expenses-and-income.md) | [Billetera y Cambio de divisa](./10-wallet-and-exchange.md)*
