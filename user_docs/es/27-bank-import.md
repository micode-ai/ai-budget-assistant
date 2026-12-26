# Importar transacciones desde tu banco

> Importa transacciones desde un extracto CSV, XLSX o PDF de tu banco. Compatible con mBank, PKO BP, Erste Bank, Alior Bank, Revolut, Wise, monobank, PrivatBank, Nubank, OFX, bancos alemanes (Sparkasse, Volksbank, DKB, ING, comdirect, Commerzbank, N26) y cualquier otro banco mediante el mapeador universal de columnas.

## Bancos compatibles

- **mBank** — exportación CSV
- **PKO BP** — exportación CSV
- **Erste Bank** — extracto PDF
- **Alior Bank** — extracto PDF
- **Revolut** — exportación Excel (o CSV)
- **Wise** — exportación CSV (multidivisa, conversiones FX detectadas automáticamente)
- **Bancos alemanes** — exportación CSV de Sparkasse, Volksbank / Raiffeisenbank, DKB, ING Deutschland, comdirect, Commerzbank, N26. Aparecen en la lista cuando la app está en alemán; **Detectar automáticamente** reconoce los archivos en cualquier idioma. Los movimientos pendientes (aún no contabilizados) se omiten para que no se importen dos veces una vez contabilizados
- **PrivatBank** — el extracto XLSX de Privat24. Aparece en la lista cuando la app está en ucraniano o ruso; **Detectar automáticamente** reconoce el archivo en cualquier idioma. Los importes se importan en la moneda de la tarjeta; una compra en otra moneda conserva su importe original en la descripción. Un archivo .xls antiguo debe guardarse antes como XLSX
- **monobank** — el extracto CSV de la app monobank, con encabezados en ucraniano o inglés. Aparece en la lista cuando la app está en ucraniano o ruso; **Detectar automáticamente** reconoce el archivo en cualquier idioma. Los importes se importan en la moneda de la tarjeta; una compra en otra moneda conserva su importe original en la descripción. Las categorías se sugieren según el código de comercio (MCC). El dinero que entra o sale de un bote («jar») aparece **sin marcar**. Las columnas de cashback y comisión no crean transacciones aparte
- **Nubank** — exportación CSV del extracto de la cuenta o de la factura de la tarjeta de crédito (ambos formatos). Las cuotas siguen visibles en la descripción («Parcela 2/10»)
- **OFX** — el archivo OFX que ofrecen Itaú, Inter, Bradesco, Nubank y muchos otros bancos, para cuentas y tarjetas. El pago de la factura de la tarjeta en el extracto de la cuenta, y el dinero movido hacia o desde el ahorro, aparecen **sin marcar** para que el mismo gasto no se cuente dos veces. Marca el pago de la factura si no importas la factura de la tarjeta. Las opciones brasileñas aparecen en la lista cuando la app está en portugués (Brasil); **Detectar automáticamente** reconoce los archivos en cualquier idioma
- **Otro** — cualquier banco, mediante el mapeador universal de columnas (CSV)
- **Hojas de cálculo** — los extractos XLSX también funcionan; la app lee la primera hoja

## Cómo importar

1. Ve a **Ajustes → Importar transacciones**
2. Elige tu banco de la lista (o **Otro (CSV)** si no está)
3. Selecciona el archivo exportado desde tu banco
4. La app muestra una vista previa — cada fila marcada como gasto, ingreso o cambio de divisa
5. Desmarca las filas que no quieras y toca **Importar**

La app omite filas que ya existen en la cuenta, comparando por fecha, importe y divisa.

**Directamente desde la app de tu banco (Android):** exporta el extracto, toca **Compartir** y elige **AI Budget**: la vista previa se abre enseguida, sin guardar antes el archivo. Archivos CSV, XLSX y OFX de hasta 5 MB, un extracto cada vez. Si compartes un PDF, elige **Extracto bancario**. No se importa nada hasta que confirmes la vista previa.

## A qué cuenta va cada registro

Si llevas varias cuentas, la vista previa sugiere a cuál pertenece cada fila: un comercio cuyas últimas compras registraste en **Casa** se sugiere para **Casa**, con la categoría que usas allí. Un comercio que usas en varias cuentas, o uno nuevo, se queda en la cuenta actual.

Toca la cuenta y la categoría de una fila para cambiarlas, solo en esa fila o en todas las del mismo comercio. La tarjeta sobre la lista muestra cuántos registros van a cada cuenta; **Dejar todo en…** los devuelve todos a la actual. Los registros de una cuenta compartida los ven sus miembros, así que revisa la tarjeta antes de importar.

Solo se ofrecen cuentas donde puedes añadir registros; no los viajes, las cuentas de inversión ni otras cuentas cifradas. Lo que una cuenta ya tiene no se vuelve a importar en ella. Al deshacer la importación se eliminan sus registros de todas las cuentas.

## Registros confirmados por el extracto

Si anotas los gastos a mano, la vista previa muestra cuántos de ellos confirma este extracto. Con **Marcarlos como revisados junto con las filas importadas** activado (por defecto), la importación marca esos registros y los nuevos, aunque no haya nada nuevo que añadir. Los gastos en efectivo nunca se marcan. Desactívalo para no marcar nada.

Tras importar, **Ver sin revisar** abre tus transacciones de las fechas del extracto solo con los gastos sin marcar y que no son en efectivo: lo que el banco no muestra, registros duplicados o importes erróneos. Deshacer una importación elimina las filas importadas, pero mantiene las marcas de tus propios registros.

## Dónde encontrar el export en tu banco

- **Revolut**: app de Revolut → Inicio → Cuentas → elige la divisa → Más (...) → Extracto → elige el periodo y el tipo de documento **Excel** → Generar
- **Wise**: wise.com → Transactions → Statements and Reports → elige rango de fechas → CSV → elige divisa/saldo → Descargar

> **Consejo Wise:** Wise genera un CSV por saldo de divisa. Importa cada divisa por separado. Hasta 469 días por exportación.

## Wise — conversiones de divisas y comisiones

Al convertir divisas en Wise (p.ej. 100 USD → EUR) se crean dos filas. La app detecta estos pares automáticamente y crea un único registro de **Cambio de divisa** (Cartera → Cambios).

Las comisiones de Wise de la columna `Total fees` se incluyen automáticamente en el importe del gasto.

## Qué se importa

Cada fila se convierte en un Gasto, Ingreso o Cambio de divisa. Las categorías se sugieren automáticamente para comercios populares. Cada fila tiene un ID único — reimportar el mismo archivo es seguro.

**Nombres de comercios más claros.** Las cadenas de tiendas conocidas se reconocen automáticamente, de modo que una línea del extracto como `BIEDRONKA 1234 WARSZAWA` se guarda simplemente como **Biedronka**. Así, una misma tienda aparece como un único comercio en tus análisis, en lugar de docenas de entradas separadas.

## «Otro» — mapeador universal

Si tu banco no está en la lista, elige **Otro (CSV)**. La app muestra una vista previa y te pide indicar qué columna contiene la fecha, el importe y la descripción. Guarda este mapeo para importaciones futuras.

## Cuando nada reconoce tu extracto

Si ninguno de los bancos anteriores encaja y el archivo no tiene un diseño de columnas simple que la app pueda adivinar por sí sola, puede pedirle a un modelo de IA que determine las columnas por ti: cuál es la fecha, cuál es el importe, etc.

**Antes de enviar nada, se te pregunta una vez.** La primera vez que esto ocurre en una cuenta, verás una pantalla que explica qué sale de tu dispositivo: para un CSV o una hoja de cálculo, solo la fila de encabezado y hasta 10 filas de ejemplo — nunca el archivo completo. Para un extracto en PDF, son las primeras 20 líneas de texto extraído. Decides una vez por cuenta; después, la app recuerda tu elección.

- **Acepta**, y el archivo se vuelve a leer con las columnas que determinó el modelo.
- **Rechaza**, y pasas directamente al mapeador manual descrito arriba. Rechazar ocurre antes de que se analice nada, así que todavía no hay nada que rellenar — asignas las columnas igual que con cualquier otro banco no compatible.

**El resultado se muestra, no se da por hecho.** Cuando la correspondencia por IA tiene éxito, la vista previa muestra una fila de chips sobre tus transacciones — algo como `Fecha → Data operacji`, `Importe → Kwota` — junto con su suposición sobre qué banco es. Es una suposición fundamentada, no una certeza: toca la fila en cualquier momento para abrir el mapeador y corregir una columna que haya identificado mal.

**Hay algunas cosas que se señalan para que las revises, no que se asuman en silencio:**
- Si el archivo no tiene ninguna columna de divisa, cada fila se interpreta en la divisa de tu propia cuenta, y un aviso te lo indica — tócalo para cambiar la divisa antes de importar; el cambio se aplica a todo el archivo.
- Leer números de un PDF es más difícil de verificar que en un CSV, así que la app intenta confirmar que lo encontrado cuadra con el saldo final del extracto. Cuando no puede confirmarlo, verás un aviso pidiéndote que revises la lista. Esto no es un error: es simplemente el caso habitual cuando un extracto no imprime un saldo corriente con el que comparar, o cuando la comprobación no cuadra.

**Los extractos en PDF requieren un plan Pro.** Leer un PDF con IA exige más procesamiento que un CSV, así que es una función Pro: una cuenta gratuita ve ahí una pantalla de mejora de plan en lugar de un mensaje de error.

Los bancos ya listados arriba (mBank, PKO BP, Erste, Alior, Revolut, Wise) no se ven afectados por nada de esto — se importan exactamente como se describe antes en esta página.

## PDF protegidos con contraseña

Si tu banco o proveedor bloquea sus archivos PDF, la app pide la contraseña al abrir el archivo. Funciona aquí con los extractos, al escanear recibos y facturas y con los archivos compartidos desde otra app. La contraseña se envía a nuestro servidor solo para abrir ese archivo: no se guarda ni se comparte con el servicio de IA. El recibo que guardas con un gasto sigue siendo el archivo original bloqueado, así que al verlo fuera de la app se pedirá la contraseña otra vez. Los bots de chat y el reenvío por correo no pueden pedir la contraseña: quita primero la protección o sube el archivo en la app.

## Transferencias entre tus propias cuentas

Cuando mueves dinero de una de tus cuentas a otra (por ejemplo, de la cuenta corriente a la de ahorro) e importas ambos extractos, el mismo dinero aparecería dos veces: como gasto en una cuenta y como ingreso en la otra.

Al importar el segundo extracto, la vista previa muestra la sección **«Parecen transferencias entre tus cuentas»**. Cada tarjeta muestra el importe, la fila de este extracto y el movimiento correspondiente ya importado en tu otra cuenta, además de lo segura que es la coincidencia.

- Las tarjetas **Coincidencia segura** (mismo día o un concepto como «traspaso propio») se aceptan por defecto; las de **Posible coincidencia** esperan tu decisión.
- Toca **Aceptar** para guardar el par como una sola transferencia, o **Ignorar** para importar la fila como siempre.
- Las filas aceptadas se marcan en la lista como **Se guardará como transferencia** y no cuentan como gastos ni ingresos.

Tras la importación, la transferencia aparece en **Cartera → Transferencias** y sustituye al movimiento correspondiente de la otra cuenta. Solo se emparejan importes en la misma moneda. **Deshacer** esa importación lo restaura todo.

## Historial de importaciones y Deshacer

La sección **Importaciones anteriores** muestra las últimas 20 importaciones. Toca la **flecha de deshacer** (↩) para revertir una importación. Todas las transacciones de ese lote se eliminarán.

- Deshacer disponible durante **30 días** desde la importación.

## ¿No ves tu banco?

Al final de **Ajustes → Importar transacciones** hay una tarjeta **«¿No ves tu banco?»**. Tócala, escribe el nombre del banco y adjunta un extracto de ejemplo.

## ¿Vienes de otra aplicación?

En **Ajustes → Importar transacciones** hay una tarjeta aparte, **«¿Vienes de otra aplicación?»**, con Monefy, Wallet by BudgetBakers y Money Manager / 1Money.

Exporta tu historial desde la aplicación anterior, elige aquí la fila correspondiente y tus transacciones se trasladan — **junto con tus categorías**. Una categoría que tenías allí y que aquí todavía no existe se crea automáticamente, para que tu historial llegue organizado y no como un montón indiferenciado.

Las transferencias entre tus propias cuentas en la aplicación anterior se omiten: no son gastos, e importarlas los contaría dos veces.

¿Tu aplicación no está en la lista? Usa **Detección automática** arriba: los formatos desconocidos se analizan automáticamente y suelen importarse sin problema.

---

*Ver también: [Gastos e ingresos](./03-expenses-and-income.md) | [Cartera y cambio](./10-wallet-and-exchange.md) | [Ajustes](./11-settings.md)*

## El informe tras una importación

Cuando una importación trae un periodo real de historial (diez gastos o más), la app abre un breve informe en lugar de un simple «listo»:

- **Gasto medio al mes** y el periodo que cubre el extracto.
- **En qué se fue tu dinero**: tus categorías principales, con importes y porcentajes.
- **Suscripciones encontradas**: cargos del mismo importe al mismo beneficiario con intervalo regular, mensual o semanal, que aún no sigues.
- **Presupuestos mensuales sugeridos**: para tus categorías más grandes sin presupuesto, a partir de tu gasto medio mensual redondeado hacia arriba.
- **Posibles duplicados**: mismo beneficiario e importe con un día de diferencia. A menudo son dos compras reales, por eso solo se muestran, nunca se eliminan; vale la pena comprobarlo con tu banco.
- **Dónde gastas más**: tus comercios principales.

Todo lo sugerido aparece ya marcado. Toca **Configurar lo seleccionado** para crear esos presupuestos y seguir esas suscripciones de una vez, desmarca antes lo que no quieras o toca **Ahora no**. No se crea nada hasta que tocas. Los importes se muestran en tu divisa de visualización.
