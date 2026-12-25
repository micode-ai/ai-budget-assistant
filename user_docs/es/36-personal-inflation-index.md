# Índice de Inflación Personal

> Controla cómo cambian con el tiempo los precios que realmente pagas, calculado a partir de tus tiques escaneados — sin coste de IA.

El Índice de Inflación Personal muestra cómo han cambiado con el tiempo los precios que realmente pagas — calculado a partir de tus propios escaneos de tiques. A diferencia de las cifras oficiales de inflación, refleja tu cesta de la compra real.

## Cómo funciona

Cuando escaneas un tique, la app extrae las líneas de productos individuales (p. ej., «Mleko Łaciate», «Chleb Razowy») y registra el precio que pagaste y el nombre del establecimiento. Con el tiempo, la app construye un historial de precios para cada producto y calcula tu inflación personal como una media ponderada de todos los productos rastreados.

La fórmula pondera los productos según cuánto gastas en ellos (los artículos que compras con frecuencia y a precios elevados influyen más en el índice), dándote una imagen fiel de cómo los cambios de precios afectan a tus gastos concretos.

## Dónde encontrarlo

El Índice de Inflación Personal aparece en la pestaña **Análisis**, debajo de la sección de Perspectivas de IA. Muestra:

- Un número principal: **«Tu inflación: +11,4 %»** durante el período seleccionado
- Cuántos productos están siendo rastreados
- Una lista de productos con sus cambios de precio individuales
- Gráfico del historial de precios y comparación de tiendas por producto (toca cualquier producto)

## Selección de período

Toca **3M**, **6M** o **12M** para cambiar el período de comparación. La app compara los precios de la primera mitad del período (la «base») con la segunda mitad (la «actual»), de modo que un período de 6 meses compara los meses 1–3 con los meses 4–6.

El índice muestra `null` hasta que al menos 3 productos hayan sido comprados en ambos períodos, base y actual.

## Comparación de tiendas

Toca cualquier producto para ver:
- Un gráfico del historial de precios a lo largo del tiempo
- Una tabla con el último precio en cada tienda donde has comprado ese producto, ordenada del más barato al más caro
- Una opción para renombrar el producto (ver más abajo)

## Precio por kg o litro

Cuando la línea del ticket indica el tamaño del envase (por ejemplo 500g o 1L), la app muestra junto al precio pagado el precio por kg o litro. La revisión de precios del ticket hace lo mismo.

- Toca **Por kg** o **Por litro** sobre el gráfico para comparar por precio unitario (disponible cuando todas las compras tienen tamaño conocido).
- **Otros tamaños** muestra el mismo producto en otros formatos, del más barato por kg o litro al más caro, para ver si el envase grande realmente compensaba.

El tamaño se lee del texto del ticket. Si no está claro, no se muestra el precio unitario, y siempre conviene mirar el ticket.

## Buscar el historial de precios de un producto

La pestaña Análisis solo muestra los productos con mayores cambios de precio. Para consultar el
historial de **cualquier** producto que hayas escaneado, ve a **Ajustes → Datos de referencia →
Productos** y usa el cuadro de búsqueda (p. ej., «aceite de oliva»). Toca un resultado para ver el
mismo gráfico de historial de precios y comparación de tiendas — incluso para un producto que solo
hayas comprado una o dos veces. Esta pantalla no tiene un número mínimo de compras, así que un
producto nuevo aparece en cuanto se escanea su primer tique.

## Gestión de nombres de productos

La app asigna automáticamente un nombre corto y limpio a cada producto (p. ej., «PIWO TYSKIE 0,5L 4,7%» → «Tyskie Piwo»). Puedes corregir o personalizar estos nombres.

### Renombrar un producto

Toca cualquier fila de producto en la sección de inflación y luego toca la opción de renombrar. Introduce el nombre que prefieras y guarda. Esto solo afecta a cómo se muestra el producto — el historial de precios subyacente se conserva.

### Gestionar todos los productos

Ve a **Ajustes → Datos de referencia → Productos** para ver todos los productos rastreados. Desde aquí puedes:

- **Ver el historial de precios y la tienda más barata** de cualquier producto (toca una fila)
- **Renombrar** cualquier producto (toca el icono de lápiz de una fila)
- **Combinar** varias variantes de un producto en una sola (mantén pulsado para seleccionar, luego toca Combinar) — útil cuando el mismo producto aparece con nombres ligeramente diferentes
- **Restablecer** un nombre personalizado al original (toca el icono de restablecer en una fila que haya sido renombrada)

### Combinar productos

Si ves «Mleko 3,2 %» y «Mleko Łaciate» por separado pero son el mismo producto, selecciona ambos, toca Combinar e introduce el nombre canónico que desees. Todo el historial de precios de ambos nombres se unificará bajo ese nombre único a partir de ese momento.

## Obtener más datos

El índice requiere al menos 3 productos con compras en ambos períodos, base y actual. Si ves el mensaje «Escanea algunos tiques», sigue escaneando tiques con el tiempo — el índice aparecerá automáticamente en cuanto haya suficientes datos disponibles.

Solo los tiques escaneados con la cámara (OCR) contribuyen al índice. Los gastos introducidos manualmente y las importaciones bancarias no incluyen líneas de productos individuales.

## Precios de la comunidad — dónde es más barato

**Dónde es más barato** (Analítica → Índice de inflación personal → banner de la comunidad) es **gratuito para todos**. Compara el precio de un producto entre tiendas con precios anónimos de recibos que otros compradores decidieron compartir.

- Es **opcional**: activa **Ajustes → Datos → Compartir precios anónimos** para contribuir. Puedes consultar los precios de la comunidad en cualquier caso. Después de guardar un recibo escaneado, la aplicación puede proponértelo una vez.
- Un precio aparece solo cuando lo han confirmado **varios compradores distintos**, así que un solo recibo nunca fija el precio de una tienda. La pantalla lo muestra, por ejemplo, como «5+ compradores».
- Por eso puede que una tienda o un producto aún no aparezca: todavía no lo confirman suficientes personas. Los precios aparecen tras unas semanas de datos.
- Nada es rastreable hasta ti: solo se guardan el producto, la zona de la tienda y el precio, nunca tu nombre, tu cuenta ni tu ubicación exacta.

## Privacidad

Todo el historial de precios se almacena en tu cuenta en el servidor. No se comparte entre cuentas ni se utiliza para construir ningún catálogo de productos compartido. Si eliminas tu cuenta, todo el historial de precios se elimina con ella. La única excepción son los precios anónimos de la comunidad, opcionales, descritos arriba.
