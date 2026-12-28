# Presupuestos

> Establece límites de gasto y realiza un seguimiento de tu progreso en tiempo real. Crea presupuestos para categorías específicas o distribuye tu presupuesto entre varias categorías, con períodos personalizables y umbrales de alerta automáticos.

## Vista general

Los presupuestos te ayudan a controlar tus gastos estableciendo límites para períodos de tiempo específicos. La aplicación rastrea tus gastos en comparación con estos límites y te notifica cuando te acercas o excedes tu presupuesto.

![Detalles del presupuesto con desglose por categoría](../img/budgets.jpg)

## La pestaña Plan

La tercera pestaña de la parte inferior de la pantalla es **Plan**. Reúne todo lo que planificas en secciones breves, cada una con un **+** para añadir algo y **Ver todo** para abrir la lista completa:

- **Presupuestos** — tus presupuestos de un vistazo; **Ver todo** abre **Todos los presupuestos**, la lista que se describe más abajo
- **Metas** — tus metas de ahorro
- **Deudas y plazos** — lo que debes y lo que te deben, con el próximo pago
- **Suscripciones** — tus cargos recurrentes y sus próximas renovaciones
- **Lista de deseos** — cosas que quieres comprar más adelante
- **Cerrar el mes** — repasa el mes y prepárate para el siguiente
- **Herramientas** — el resto de las herramientas de planificación

Una sección que aún está vacía te invita a añadir el primer elemento. Si una sección no se puede cargar, tócala para intentarlo de nuevo. Si solo tienes acceso de lectura a una cuenta, los botones **+** están ocultos. En un ordenador las secciones se organizan como un tablero.

## Lista de presupuestos

**Todos los presupuestos** (**Plan → Presupuestos → Ver todo**) muestra todos tus presupuestos activos:

- **Nombre del presupuesto** y período (Diario, Semanal, Mensual, Anual, Personalizado)
- **Barra de progreso** — indicador visual de gasto vs. límite
- **Importe gastado** del presupuesto total (por ejemplo, "2 846 zl de 20 000 zl")
- **Insignia de estado**:
  - **En camino** (verde) — el gasto está dentro del límite
  - **Presupuesto excedido** (rojo) — el gasto ha superado el límite
- Importe **restante** o excedente

> **Nota:** Si aún no tienes presupuestos, verás un mensaje: "Crea un presupuesto para comenzar a rastrear tus límites de gasto."

## Crear un presupuesto

### Paso a paso

1. Toca **Crear presupuesto** en **Todos los presupuestos** (o el botón **+**, o el **+** de la sección Presupuestos de la pestaña Plan)
2. Introduce un **Nombre del presupuesto** (por ejemplo, "Supermercado mensual") — opcional: si lo dejas vacío, el presupuesto toma el nombre de su categoría o de su periodo («Presupuesto mensual»)
3. Selecciona la **Moneda**
4. Elige un **Modo de presupuesto**:
   - **General** — un importe total único, opcionalmente vinculado a una categoría
   - **Por categorías** — distribuye el presupuesto entre varias categorías, cada una con su propio límite
5. Introduce el **Importe** (modo General) o añade categorías con importes (modo Por categorías)
6. Elige un **Período**:
   - **Diario** — se reinicia cada día
   - **Semanal** — se reinicia cada semana
   - **Mensual** — se reinicia cada mes
   - **Anual** — se reinicia cada año
7. Establece el umbral de **Alerta en** (por defecto: 80%) — recibirás una notificación cuando el gasto alcance este porcentaje
8. Toca **Crear presupuesto**

### Modo «Por categorías»

En el modo **Por categorías** puedes asignar un límite de gasto a cada categoría:

- Toca **Añadir categoría** para seleccionar una categoría de la lista
- Introduce el importe para cada categoría
- El presupuesto total es igual a la suma de todos los importes por categoría
- Puedes añadir tantas categorías como necesites

## Recibos escaneados y presupuestos por categoría

Cuando un recibo escaneado se divide automáticamente entre categorías — alimentación, artículos del hogar, un depósito de botella —, la parte de cada categoría ahora cuenta para el presupuesto de esa categoría, en proporción a la división. Un presupuesto de una categoría que solo aparece dentro de una división de recibo, como Alcohol o el depósito, por fin se contabiliza correctamente en lugar de mostrar siempre cero — y un presupuesto de Alimentación deja de contar los artículos del hogar o el depósito del mismo recibo.

Esto también se aplica a los recibos que ya escaneaste, no solo a los nuevos — tus totales de presupuesto, incluido el Historial de gastos, se actualizan automáticamente. No hace falta volver a escanear nada.

## Detalles del presupuesto

Toca cualquier presupuesto para ver sus detalles completos:

- **Visualización de progreso** — barra que muestra lo gastado vs. el límite
- **Estado** — En camino o Presupuesto excedido
- **Desglose por categorías** — para presupuestos con varias categorías, verás el progreso de cada una:
  - Punto de color + nombre de categoría
  - Gastado / asignado
  - Barra de progreso por categoría (verde/amarillo/rojo)
- **Subcategorías** — si una categoría asignada tiene subcategorías (por ejemplo Alimentación con Pan y Queso), su línea suma todo el grupo y muestra debajo un desglose por subcategoría, más una fila **Sin subcategoría** para los gastos registrados directamente en la categoría principal. El gasto de una subcategoría que también tiene su propia asignación cuenta en ambas líneas, pero el total general del presupuesto cuenta cada gasto una sola vez. La estructura actual de categorías se aplica también a periodos pasados, así que mover una categoría cambia las cifras anteriores.
- **Período** — el rango de tiempo del presupuesto
- **Umbral de alerta** — el punto de activación de la notificación (por ejemplo, 80%)
- **Días restantes** — cuántos días quedan en el período actual
- **Total proyectado** — gasto total estimado para el final del período
- **Activo/Inactivo** — estado actual del presupuesto

### Acciones:
- **Editar** (icono de lápiz) — modificar el nombre, importe, categorías, período o umbral de alerta
- **Eliminar** — eliminar el presupuesto (con confirmación)

## Cambiar el límite de un solo periodo

Un mes de fiestas o una mudanza no tiene por qué parecer un fracaso. En los detalles del presupuesto, toca **Cambiar para este periodo** o **Cambiar para el próximo periodo**, escribe el límite y, si quieres, una nota. Solo vale para ese periodo: el progreso, la previsión, las alertas y el historial lo usan, y después vuelve el límite habitual. En el gráfico del historial el periodo cambiado lleva **\*** y muestra ambos límites. **Volver al límite habitual** quita el cambio.

Se necesita conexión. Un presupuesto personalizado tiene un solo periodo, así que edita el importe. Los límites por categoría de un presupuesto con varias categorías no cambian. Las cuentas con importes cifrados no tienen esta opción, y con cifrado de texto no hay nota.

## Historial de gastos

La tarjeta **Historial** muestra cómo has cumplido tu presupuesto durante los últimos 6 períodos. Disponible para todos los tipos de período excepto Personalizado.

- **Gráfico de barras** — cada grupo muestra dos barras: tus gastos reales (de color) y el límite del presupuesto (gris) para ese período.
  - Barra verde — gastos dentro del límite
  - Barra roja — límite superado
- **Resumen de cumplimiento** — p. ej., «Excedido 3 de 6 períodos» o «Ahorro prom.: 42 $»
- **Exceso promedio** — si superaste el límite en algunos períodos, muestra el importe promedio excedido

> **Consejo:** Usa la tarjeta de historial para detectar patrones de gasto excesivo recurrentes. Si ves 3–4 barras rojas seguidas, considera aumentar el límite o ajustar tus hábitos en esa categoría.

## Mes financiero (inicio de período personalizado)

Por defecto, los presupuestos mensuales siguen el mes natural. Si tus ingresos llegan a mitad de mes, el Propietario de la cuenta puede desplazar el día de inicio en su lugar — por ejemplo, el día 10 hace que el período de un presupuesto mensual vaya del 10 al 9 del mes siguiente. Configúralo en **Ajustes de la cuenta → Mes financiero** (ver [Cuentas](./09-accounts.md)). El cambio es retroactivo para los períodos e historial pasados, sin alterar ningún dato de gastos o ingresos.

## Editar un presupuesto

Toca el **icono de lápiz** en la pantalla de detalles del presupuesto para cambiar al modo de edición:

- Cambiar el nombre del presupuesto, moneda, período o umbral de alerta
- Cambiar entre los modos **General** y **Por categorías**
- En modo Por categorías: añadir, eliminar o cambiar importes de categorías
- Toca **Guardar** para aplicar los cambios, o **Cancelar** para descartarlos

## Alertas de presupuesto

La aplicación monitoriza automáticamente tus presupuestos y envía notificaciones:

- **Alerta de umbral** — cuando el gasto alcanza el porcentaje de alerta establecido (por ejemplo, 80%)
- **Alerta de presupuesto excedido** — cuando el gasto supera el 100%
- El color de la barra de progreso cambia dinámicamente:
  - Verde — menos del 80% utilizado
  - Amarillo/Naranja — 80–100% utilizado
  - Rojo — más del 100% utilizado

> **Consejo:** La tarjeta de Presupuesto mensual en el Panel muestra el estado de tu presupuesto principal de un vistazo.

## Preguntas frecuentes

- **P: ¿Puedo tener múltiples presupuestos al mismo tiempo?**
  **R:** Sí. Puedes crear tantos presupuestos como necesites — para diferentes categorías, períodos o gasto general.

- **P: ¿Cuál es la diferencia entre los modos General y Por categorías?**
  **R:** General establece un límite total único (opcionalmente para una categoría). Por categorías permite establecer límites individuales para cada categoría — útil cuando quieres rastrear alimentación, transporte y ocio por separado dentro de un mismo presupuesto.

- **P: ¿Qué sucede cuando termina el período de un presupuesto?**
  **R:** El presupuesto se reinicia automáticamente para el nuevo período. Los datos de gasto anteriores se conservan en Análisis.

- **P: ¿El presupuesto rastrea gastos en todas las monedas?**
  **R:** Cada presupuesto está vinculado a una moneda. Solo los gastos en esa moneda cuentan para el presupuesto.

## Reducir una categoría en un porcentaje

Al elegir una categoría al crear un presupuesto, puedes escoger **10 / 20 / 30 % menos** que el mes pasado, la media de 3 meses o el mismo mes del año pasado. El importe se rellena solo; después es un presupuesto normal.

---

*Ver también: [Panel](./02-dashboard.md) | [Análisis](./06-analytics.md)*

## Cierre del mes

Dos días antes de que acabe el mes (o tu mes financiero), la app envía una lista corta: transacciones sin categoría, posibles duplicados y pagos recurrentes aún sin registrar. Toca una fila para corregirla en la pantalla habitual; los pasos hechos se marcan solos. Si todo está en orden, no se envía nada. Se desactiva en Ajustes → Notificaciones → Lista de fin de mes.

Los posibles duplicados y los pagos recurrentes aparecen en la propia lista. Abre un registro para revisarlo o borrar el que sobra, o toca **No son duplicados** si son compras distintas, por ejemplo un billete para cada miembro de la familia: no volverán a aparecer. Junto a un pago recurrente, **Registrar** añade el pago de este mes; un pago que ya introdujiste a mano o que llegó del banco cuenta como registrado si el nombre coincide.

## Presupuestos desde tu historial

Cuando tengas al menos dos meses completos de gastos, la pantalla vacía de Presupuestos muestra **Sugerir presupuestos según mi historial**. La app propone un límite mensual por categoría: el gasto mensual típico (mediana) de tus últimos 3 meses completos, redondeado, en tu moneda. Se omiten las categorías raras o puntuales y las que ya tienen un presupuesto mensual. Edita cualquier importe, desmarca filas y toca **Crear presupuestos**.
