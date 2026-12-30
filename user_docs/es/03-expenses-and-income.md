# Gastos e Ingresos

> Visualiza, agrega y gestiona todas tus transacciones. Alterna entre las pestanas de Gastos e Ingresos, con soporte para multiples monedas, categorias, etiquetas, proyectos y division de gastos.

## Lista de transacciones

![Lista de transacciones con gastos](../img/expenses-2.jpg)

La pantalla de **Transacciones** tiene dos pestanas en la parte superior:
- **Gastos** — todos tus gastos, ordenados por fecha (los mas recientes primero)
- **Ingresos** — todas tus entradas de ingresos

Cada transaccion muestra:
- Icono de categoria
- Descripcion (por ejemplo, "Hosting", "Alquiler", "Guarderia")
- Fecha
- Importe con moneda, con codigo de colores: rojo para gastos (por ejemplo, **-3 750,00 zl**), verde para ingresos

Toca cualquier transaccion para ver sus detalles completos.

### Acciones rapidas (pulsacion larga)

Mantén presionada cualquier transaccion en la lista para abrir el menu de acciones rapidas:
- **Editar** — abrir la transaccion en modo de edicion
- **Duplicar** — crear una nueva transaccion con los mismos datos
- **Eliminar** — eliminar la transaccion (con confirmacion)

El encabezado también muestra el importe total de los gastos seleccionados en tu moneda de visualización (con «≈» si se convirtieron importes). Tócalo para copiarlo. Los cobros pendientes de cuentas divididas no se incluyen, como en cualquier total de gastos.

> **Nota:** Duplicar y Eliminar solo estan disponibles para propietarios y editores de la cuenta.

### Acciones masivas

En los gastos, el menu tambien incluye **Seleccionar varios**. Tocalo para activar el modo de seleccion multiple:
- Toca las filas para marcar las que quieras, o usa **Seleccionar todo** para marcarlas todas
- La barra inferior te permite actuar sobre todos los gastos seleccionados a la vez: **Asignar categoria**, **Anadir etiqueta** o **Eliminar**
- Toca **Cancelar** para salir del modo de seleccion multiple sin hacer cambios

Usa el boton flotante **+** (esquina inferior derecha) para agregar una nueva transaccion.

### Filtros

En el móvil, el botón **Filtros**, a la izquierda de los periodos, abre los demás filtros: categoría, comercio, método de pago, **Solo sin verificar** y **Solo recurrentes**. Los filtros activos aparecen como chips sobre la lista; toca un chip para quitarlo.

**Encontrar las compras más grandes.** En el teléfono, abre **Filtros → Orden** y elige **Mayores primero** o **Menores primero**; en el ordenador, haz clic en el encabezado de la columna **Importe**. Se reordena todo el periodo que estás viendo y cada fila conserva su fecha. Los importes en distintas monedas se comparan por su valor en tu moneda principal.

### Vistas guardadas

Con filtros o búsqueda activos, toca **+ Guardar vista**, ponle nombre y aparecerá como chip sobre la lista. Toca el chip para reaplicarla; mantén pulsado para renombrar o eliminar. Los periodos se guardan de forma relativa («este mes»). El plan gratuito guarda 5 vistas, Pro sin límite. Las vistas se guardan en este dispositivo.

### Conciliar con tu banco

Toca el círculo de un gasto para marcarlo como conciliado con tu banco. La barra sobre la lista muestra cuántos están verificados, **Solo sin verificar** oculta los marcados y el botón de doble marca verifica todos los mostrados.

## Agregar un nuevo gasto (Manual)

![Formulario de nuevo gasto](../img/expense-3.jpg)

### Paso a paso

1. Toca el boton **+** en la pantalla de Transacciones, o **Agregar gasto** desde el Panel
2. Si usas el boton **+**, selecciona **Entrada manual** del menu
3. Toca el simbolo de moneda para cambiar la moneda (USD, EUR, PLN, GBP, UAH, RUB, BYN)
4. Introduce el **importe**
5. Introduce una **Descripcion** (por ejemplo, "Para que fue este gasto?")
6. Toca la **Fecha** — viene rellenada con la de hoy; tócala para registrar el gasto en un día anterior
7. Selecciona una **Categoria** de las fichas:
   - Comida y Restaurantes, Supermercado, Transporte, Compras, Entretenimiento, Salud y Fitness, Facturas y Servicios, Educacion, Viajes, Cafe y Bebidas, Suscripciones, Ropa, Cuidado personal
   - Toca **Todas…** (al principio de la fila) para abrir la lista completa con búsqueda y **Nueva categoría**
8. En **Corresponde a** elige para quién o para qué es el gasto: un hijo, una mascota, un coche o un proyecto — opcional
9. En **Añadir** abre lo que más necesites: **Pagado con**, **Etiquetas**, **Propina**, **Ubicación**, **Consumo**, **Repetir**, **Dividir gasto** o **Prestar dinero** — opcional
10. Toca **Guardar gasto**

### Categorias

La aplicacion incluye 14 categorias de gastos predefinidas. El selector muestra solo las categorías que más usas, con la actual primero; toca **Todas…** para abrir la lista completa, buscar en ella o crear una categoría personalizada con **Nueva categoría**. Cada categoria tiene un color unico para facilitar su identificacion en graficos y listas.

Toca el filtro de categoría encima de la lista de transacciones para filtrar por categoría. Funciona en ambas pestañas, Gastos e Ingresos:

- Elige una categoría para ver solo esas transacciones
- Elige **Sin categoría** para ver todo lo que aún está sin clasificar
- Elige **Todo** para quitar el filtro

El filtro de categoría se combina con el periodo de arriba, así que para encontrar entradas antiguas sin categoría, pon primero el periodo en **Todos**.

### Sugerir categorías para gastos sin categoría

Cuando tu cuenta tiene gastos sin categoría — algo habitual tras escanear varios recibos — aparece un banner encima de la lista de transacciones: **Gastos sin categoría: N**, con un botón **Sugerir categorías**.

Tócalo para abrir **Categorizar gastos**. La app analiza tus gastos sin categoría (verás **Analizando gastos…**) y los agrupa:

- ✚ **Nueva categoría** — solo se creará si aplicas los cambios
- ● **Categoría existente** — una que ya tienes
- **No se pudo determinar** — todo aquello de lo que el asistente no estaba seguro; elige tú la categoría o déjalo así

Para cada grupo puedes:
- Tocar el nombre del grupo para renombrar una nueva categoría antes de crearla
- Tocar **▾** junto a un grupo para redirigir todo el grupo — a otra categoría existente, a otro nombre de categoría nueva, o a **+ Crear nueva categoría**
- Tocar **Elegir** (o **▾**) junto a un gasto individual para mover solo ese
- Desmarcar un grupo para dejar esos gastos sin cambios

No se crea ni cambia nada hasta que toques **Aplicar (N)** — que se muestra como **Aplicar (N) · categorías nuevas: K** cuando el plan incluye categorías nuevas. Después verás **Categorizados: N · categorías nuevas: K**.

Algunas cosas útiles de saber:
- Las sugerencias basadas en IA están limitadas a unas pocas pasadas por cuenta y día. Cuando se agotan, un aviso indica que el resto del día solo se muestran sugerencias basadas en reglas — las sugerencias que vienen de un comerciante que ya le enseñaste a la app (recategorizándolo antes) siguen funcionando siempre, sin límite diario.
- Los gastos cifrados no pueden ser leídos por el servidor para esta función y se omiten; verás cuántos, si los hay.
- Si no queda nada por sugerir, verás **Por ahora no hay nada que sugerir.**
- Si la carga falla, toca **Reintentar**.
- Los miembros con el rol de **Observador** en una cuenta compartida no ven este banner — categorizar es un cambio que solo pueden hacer los Editores y el Propietario.

En la pantalla de escritorio (web), la misma revisión se abre como un cuadro de diálogo.

La misma revisión también está disponible en la pestaña Ingresos — toca **Sugerir categorías** ahí para las entradas de ingresos sin categoría.

### Etiquetas

Las etiquetas te ayudan a organizar gastos con etiquetas personalizadas:
- Busca etiquetas existentes usando el campo de busqueda
- Selecciona entre etiquetas recientes o populares
- La IA puede sugerir etiquetas relevantes basadas en tu descripcion
- Las etiquetas aparecen como fichas (por ejemplo, **#te**, **#cerveza**, **#supermercado**)

### Proyectos

Vincula gastos a proyectos para un seguimiento agrupado:
- Selecciona un proyecto existente (por ejemplo, **Vacaciones**)
- Toca **Crear proyecto** para crear uno nuevo sin salir del gasto: queda elegido al momento
- Consulta los totales de gasto del proyecto en la seccion de Proyectos
- Cambia o quita el proyecto mas tarde: abre el gasto, toca **Editar** y elige otro proyecto o toca **Borrar**
- Añade muchos gastos anteriores a la vez: selecciónalos en la lista de transacciones y elige **Asignar proyecto**, o abre el proyecto y toca **Añadir gastos** para elegir entre los gastos sin proyecto
- Antes de guardar ves cuánto se añade y cuántos gastos se mueven desde otro proyecto. Ahí mismo está **Quitar del proyecto**. Requiere conexión a internet

### Comercio

Registra dónde gastaste — el comercio (tienda o negocio):
- Se rellena automáticamente al escanear un recibo o importar transacciones de banco/Wise
- Añádelo o edítalo manualmente en cualquier gasto; empieza a escribir para elegir entre comercios que ya has usado
- Se muestra en el gasto y en la lista; toca el filtro de comercio en la pestaña Gastos para ver todo el gasto en un comercio
- El filtro de comercios permite elegir **varios comercios a la vez** (toca de nuevo para quitar uno), y la pestaña Gastos muestra el **total de lo filtrado**, convertido a tu moneda principal
- Gestiona tus comercios en **Ajustes → Comercios**: renombrar, fusionar duplicados o eliminar un comercio
- Al escanear un recibo o usar la voz, el comercio se asocia a los que ya tienes para evitar duplicados

### Dividir gasto

Divide un gasto individual entre multiples categorias:
1. Toca **Dividir gasto** en el formulario de gasto
2. Agrega categorias con importes o porcentajes
3. El total debe ser igual al importe original del gasto
4. Toca **Confirmar division**

> **Consejo:** Usa **Sugerir division** para que la IA recomiende como dividir el gasto.

### Gastos recurrentes

Convierte cualquier gasto en una serie de pagos previstos — en el formulario de creación o más tarde, en un gasto que ya guardaste:

1. Toca **Repetir**
2. Elige con qué frecuencia se repite: **Semanal**, **Mensual** o **Anual**
3. Guarda — el gasto no se registra solo. El día del pago la app te lo recuerda, y el pago aparece en **Facturas de este mes**, en la pestaña Análisis

Cuando pagues, toca el recordatorio o **Registrar** junto a la factura: se abre el formulario con el importe anterior, que puedes cambiar. La factura también se marca sola cuando llega un pago con el mismo nombre — escrito a mano, capturado de una notificación del banco o importado de un extracto —, sea cual sea el importe. Es útil para facturas que cambian cada mes, como el agua, la luz o el gas.

> **Consejo:** No hace falta decidirlo al registrar el gasto. Abre cualquier gasto que aún no forme parte de una serie, toca **Editar**, activa **Repetir**, elige un período y guarda — el mismo interruptor que en el formulario de creación.

Un gasto que ya forma parte de una serie muestra en su pantalla de detalles un aviso **Parte de una serie recurrente** en lugar del interruptor, con el período (por ejemplo, «Se repite Mensual»). Toca **Detener repetición** para terminar la serie — los pagos ya registrados se mantienen, solo se detienen los recordatorios.

**Una serie con final.** Para un contrato de 12 meses o una cuota que termina en junio, ajusta **Termina** debajo del período: **Nunca**, **En fecha** o **Tras N** pagos. Después no habrá recordatorios ni importes en las previsiones. El aviso de una serie existente muestra cuántos pagos faltan y hasta cuándo; toca **Cambiar** para editar el final (requiere conexión). Cuando la serie termina, recibes una notificación con el total registrado en ella. ¿Pagas una compra a plazos? Usa un plan de cuotas.

Los gastos recurrentes llevan un icono de repetición en la lista de movimientos. Para ver solo esos, activa **Solo recurrentes** encima de la lista (en el ordenador, también en el panel de filtros).

### Gastos sin terminar

Si sales del formulario de un gasto nuevo sin guardarlo, lo que escribiste se conserva como borrador. Encima de la lista de transacciones aparece la fila **Retomar borrador**: tócala para continuar o toca la cruz para descartarlo. También puedes mantener pulsado el botón de añadir. Se guarda un borrador por cuenta, solo en este dispositivo, durante 7 días. Se elimina al cerrar sesión, al cambiar de cuenta y al guardar el gasto.

### Formas más rápidas de añadir gastos

Escribir cada gasto a mano es la forma más lenta. Cuando hayas añadido unos diez gastos a mano, la app te mostrará una sola vez opciones más rápidas — cada una abre su propia pantalla:

- **Escanear un ticket** — haz una foto; el importe, la tienda y los artículos se rellenan solos
- **Dilo en voz alta** — dicta el gasto y se anota por ti
- **Telegram o WhatsApp** — envía al bot un mensaje, una nota de voz o la foto de un ticket
- **Importar un extracto bancario** — añade muchas operaciones a la vez desde un archivo
- **Notificaciones del banco** (Android) — los avisos de pago de la app de tu banco se convierten en gastos

La sugerencia aparece una sola vez, y nunca si ya usas alguna de estas formas. Toca **Ahora no** para cerrarla; cada opción sigue disponible en su lugar habitual de la app.

## Agregar ingresos

### Paso a paso

1. Ve a la pestana **Transacciones** y cambia a la pestana **Ingresos**
2. Toca el boton **+**
3. Toca el simbolo de moneda para seleccionar tu moneda
4. Introduce el **importe**
5. Introduce una **Descripcion** (por ejemplo, "De donde proviene este ingreso?")
6. Toca la **Fecha** — viene rellenada con la de hoy; tócala para registrar el ingreso en un día anterior
7. Selecciona una **Categoria**: Salario, Freelance, Inversiones, Regalos u Otros ingresos
8. Agrega **Notas** opcionales
9. Toca **Guardar ingreso**

## Detalles del gasto

Toca cualquier gasto para ver sus detalles completos:

- **Descripcion** e importe con moneda
- **Fecha** del gasto
- **Categoria** con indicador de color
- **Notas** (si se agregaron)
- **Agregado por** — en cuentas compartidas; muestra el nombre del miembro de la cuenta que creó esta entrada
- **Estado de sincronizacion** — pendiente, sincronizado, conflicto o error
- **Fuente** — Entrada manual, Entrada de voz, Escaneo de recibo, Importado o Captura automática (los registros de una notificación bancaria o de una importación están marcados para que se distingan) · **Grupo compartido** marca tu parte de un gasto del grupo (ver Grupos compartidos), y **Vinculado al grupo** un pago que queda fuera de los totales porque en su lugar se cuenta tu parte
- **Articulos del recibo** — articulos individuales (para recibos escaneados, o extraídos después mediante **Extraer artículos**) Al añadir, editar o eliminar un artículo aquí, el total del gasto cambia en el precio de ese artículo, así que una comisión que añadas se cuenta; **Extraer artículos** nunca cambia el total.
- **Imagen del recibo** — ver, compartir, guardar en galería, reemplazar o eliminar la foto del recibo. Los recibos PDF muestran una vista previa del documento para abrir. Si aun no hay recibo adjunto, toca **Adjuntar recibo** — elige **Tomar foto**, **Desde la galería** o **Elegir PDF**. Funciona para cualquier gasto, incluidos los agregados manualmente. Si el recibo se adjuntó después de crear el gasto, toca **Extraer artículos** en la tarjeta del recibo para que la IA lo vuelva a leer y añada sus líneas al gasto (con confirmación si ya hay artículos; cada ejecución consume una petición de IA)

### Acciones en los detalles del gasto:
- **Editar** — modificar el gasto, incluida su **moneda** (toca el chip de moneda junto al importe; el importe no se convierte, solo se reetiqueta); si aún no forma parte de una serie recurrente, también puedes activar **Repetir** aquí para iniciar una
- **Copiar** — crear un duplicado
- **Eliminar** — eliminar el gasto (con confirmacion)
- **Mover a otra cuenta** — para un gasto anotado en la cuenta equivocada. Si esa tienda casi siempre se anota en otra de tus cuentas, la app te la propone sola — justo después de guardar y en la pantalla del gasto: toca **Mover**, o ✕ si está donde debe (entonces la app deja de preguntar por esa tienda en esta cuenta)

### Editar un gasto

Toca **Editar** para abrir el formulario. **Corresponde a** muestra en un solo lugar para quién o para qué es el gasto: un hijo, una mascota, un coche o un proyecto. Toca un nombre para elegirlo; para una mascota o un coche, el tipo de gasto se abre debajo. En **Añadir** está lo que el gasto todavía no tiene: etiquetas, ubicación, consumo, repetición, documentos. Nada se guarda hasta que tocas **Guardar**, y **Cancelar** deshace los cambios. La excepción son los documentos: el archivo se sube en cuanto lo eliges. La mascota, el coche y el consumo necesitan conexión; si no se pudieron guardar, la app te avisa y el formulario sigue abierto.

## Detalles del ingreso

Toca cualquier entrada de ingreso para ver los detalles:
- Descripcion, fecha, categoria, notas
- **Agregado por** — en cuentas compartidas, muestra quién creó esta entrada de ingreso
- **Editar** — modificar el ingreso, incluida su **moneda** (toca el chip de moneda junto al importe; el importe no se convierte, solo se reetiqueta) — o eliminarlo

## Preguntas frecuentes

- **P: Puedo agregar gastos en diferentes monedas?**
  **R:** Si. Toca el simbolo de moneda en el formulario de gasto para alternar entre USD, EUR, PLN, GBP, UAH, RUB y BYN. También puedes cambiar la moneda de un gasto ya guardado: toca **Editar** y luego el chip de moneda junto al importe. Esto solo reetiqueta el importe, no lo convierte.

- **P: Puedo cambiar la moneda de un ingreso despues de guardarlo?**
  **R:** Si — abre la entrada de ingreso, toca **Editar**, luego el chip de moneda junto al importe y elige una nueva moneda. Igual que con los gastos, esto solo reetiqueta el importe, no lo convierte.

- **P: Como edito un gasto existente?**
  **R:** Toca el gasto en la lista para abrir los detalles, luego toca **Editar**.

- **P: Cual es la diferencia entre categorias y etiquetas?**
  **R:** Cada gasto tiene una categoria (por ejemplo, "Comida y Restaurantes") pero puede tener multiples etiquetas (por ejemplo, #almuerzo, #trabajo). Las categorias se usan para presupuestos y graficos; las etiquetas proporcionan flexibilidad adicional para filtrar.

- **P: Por que la pestana de Transacciones se abre al instante, incluso sin internet?**
  **R:** La aplicacion guarda tus transacciones localmente en tu dispositivo. Al abrir la pestana, la lista se muestra de inmediato desde esa copia local, y los cambios nuevos del servidor se cargan en segundo plano. Si la lista esta vacia en el primer inicio, veras brevemente un indicador de carga mientras el dispositivo obtiene tus datos.

### Calcular en el campo de importe

En el campo de importe puedes escribir una operación sencilla, por ejemplo `12.50+3.20*2`. Usa `+ − × ÷` y paréntesis; `,` o `.` sirven como separador decimal. El resultado aparece bajo el campo y ese número se guarda. Si la operación no es válida, Guardar queda desactivado.

### Sugerencia de moneda local

Si registras un gasto en el extranjero y ya permitiste la ubicación, un chip ofrece la moneda local (p. ej. «¿En Chequia? Usar CZK»). Tócalo para cambiar; se recuerda 14 días. Toca la cruz para dejar de sugerir ese país. La app nunca pide la ubicación solo para esto.

---

*Ver tambien: [Entrada de voz y Escaneo de recibos](./04-voice-and-receipt.md) | [Presupuestos](./05-budgets.md)*

### Repetir un gasto

Abre un gasto y toca el icono **Repetir** para crear una copia con la fecha de hoy (importe, categoría, comercio, etiquetas). Se abre para editarla rápido. No se copian recibos, artículos ni divisiones.

## Exportar recibos como ZIP

En la pantalla **Recibos**, ajusta los filtros (periodo, tienda, categoría, importe) y toca **Exportar ZIP**. Obtienes un archivo con las imágenes y PDF de los recibos y un `index.csv` con fecha, tienda, importe, categoría y nombre de archivo, útil para tu gestor o una reclamación. Hasta 100 recibos (100 MB) por exportación; acota los filtros para el resto. Los recibos cifrados de extremo a extremo no se incluyen.

### Nóminas y facturas

Arriba en la pantalla **Recibos**, cambia a **Ingresos** para ver todos los archivos adjuntos a tus ingresos, con descripción, fecha e importe. Toca una fila para abrir el ingreso, o el botón de descarga para obtener el archivo. La búsqueda, el periodo y el importe también funcionan aquí, y **Año pasado** elige todo el año natural anterior para tu declaración. **Exportar ZIP** empaqueta estos archivos con un `income-index.csv`. Para entregarlo todo de una vez, quédate en **Gastos**, marca **Añadir también mis documentos de ingresos** y exporta: los archivos de ingresos se eligen solo por periodo y van a la carpeta `income`. En una cuenta compartida solo ves los archivos de los ingresos que tú añadiste.

### Comprobación de importes inusuales

Si un importe es al menos diez veces lo habitual en esa categoría, la app pregunta una vez al guardar: «¿Querías decir 12.50?». Usa la sugerencia o mantén lo escrito. Desactívalo en Ajustes → Datos.

### Adjuntar documentos a un gasto

Abre un gasto y toca **Añadir documento** en la tarjeta **Documentos** para adjuntar una factura en PDF o una foto de garantía (hasta 3 archivos de 5 MB). Toca un archivo para abrirlo o compartirlo, o la papelera para quitarlo. Las fotos se reducen antes de subirlas. Los gastos cifrados no admiten documentos.

### Adjuntar una nómina o factura a un ingreso

Abre un ingreso y toca **Añadir documento** en la tarjeta **Documentos** para adjuntar una nómina o la factura que emitiste (PDF o foto, hasta 3 archivos de 5 MB) y tenerla a mano al declarar impuestos. En una cuenta compartida solo ve los archivos quien añadió el ingreso, ni siquiera el propietario de la cuenta. Un ingreso con archivo muestra un clip en la lista. Necesitas conexión; los ingresos cifrados no admiten documentos. Los archivos se incluyen en la exportación de todos los datos si incluyes los recibos.

## Registrar una propina

Cuando pagues en un restaurante, introduce la cuenta como importe y rellena el campo opcional **Propina** o pulsa 5 %, 10 %, 15 % o 20 %. El total guardado es la cuenta más la propina, y esta se conserva por separado: aparece en el gasto y como fila **Propinas** en Análisis.

## Registrar cómo pagaste

En **Añadir**, toca **Pagado con** y elige **Efectivo**, **Tarjeta**, **Transferencia** u **Otro**; para una tarjeta puedes escribir su nombre (p. ej. Visa 1234). Toca de nuevo la opción para quitarla. El método aparece en el gasto y Análisis muestra **Por método de pago** cuando hay al menos un gasto marcado.

**Se rellena solo.** Un ticket escaneado rellena el método de pago con lo que imprime (efectivo, tarjeta, BLIK) y, si el comprobante del terminal muestra un número de tarjeta enmascarado, también la tarjeta (por ejemplo •1234); revísalo antes de guardar. La importación de extractos y las notificaciones bancarias capturadas marcan los pagos con tarjeta como **Tarjeta** y las transferencias y BLIK como **Transferencia**. Las retiradas de efectivo y lo que no esté claro quedan en blanco, y nunca se reemplaza un método que elegiste tú.

**Buscar por forma de pago.** En cuanto haya algo etiquetado, la lista de transacciones tiene el filtro **Pagado con**: un método, una tarjeta concreta (se reconoce por sus últimas cuatro cifras) o sin especificar. También indica cuántos gastos del mismo periodo no tienen método, porque no entran en el total. En Análisis, toca una fila de **Por método de pago** para abrir esa lista (no mientras haya una sola moneda seleccionada). También puedes preguntar al chat de IA, por ejemplo «¿cuánto pagué en efectivo en noviembre?».

Si una transacción está en una moneda distinta de la principal, una línea gris bajo el importe muestra aproximadamente su valor en tu moneda principal (por ejemplo `≈ 54,10 PLN`) al tipo de cambio de hoy. Se oculta si no se conoce el tipo y se enmascara en el modo privacidad.

**Compartir una transacción.** En un gasto, toca el icono de compartir para enviar un texto breve con el comercio, la fecha, el importe y los artículos del recibo. La categoría y la nota quedan ocultas salvo que las actives; el nombre de la cuenta y los saldos nunca se incluyen. No disponible para gastos con cifrado de extremo a extremo.
