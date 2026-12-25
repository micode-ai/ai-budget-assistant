# Índice de inflação pessoal

> Acompanhe como mudam ao longo do tempo os preços que realmente paga, calculados a partir dos seus talões digitalizados — sem custo de IA.

O Índice de inflação pessoal mostra como mudaram ao longo do tempo os preços que realmente paga — calculado a partir das suas próprias digitalizações de talões. Ao contrário dos números oficiais da inflação, reflete o seu verdadeiro cabaz de compras.

## Como funciona

Quando digitaliza um talão, a aplicação extrai cada linha de artigo (por ex., «Mleko Łaciate», «Chleb Razowy») e regista o preço que pagou e o nome da loja. Com o tempo, a aplicação constrói um histórico de preços para cada produto e calcula a sua inflação pessoal como uma média ponderada de todos os produtos acompanhados.

A fórmula pondera os produtos pelo quanto gasta neles (os artigos que compra com frequência e a preços elevados pesam mais no índice), dando-lhe uma imagem justa de como as variações de preço afetam os seus gastos concretos.

## Onde o encontrar

O Índice de inflação pessoal aparece no separador **Análise**, por baixo da secção Análises de IA. Mostra:

- Um número de destaque: **«A sua inflação: +11,4%»** no período selecionado
- Quantos produtos estão a ser acompanhados
- Uma lista de produtos com a variação de preço de cada um
- Gráfico do histórico de preços e comparação entre lojas para cada produto (toque em qualquer produto)

## Escolher o período

Toque em **3M**, **6M** ou **12M** para mudar o período de comparação. A aplicação compara os preços da primeira metade do período (a «base») com os da segunda metade (o «atual»), pelo que um período de 6 meses compara os meses 1–3 com os meses 4–6.

O índice mostra `null` até que pelo menos 3 produtos tenham sido comprados tanto no período base como no atual.

## Comparação entre lojas

Toque em qualquer produto para ver:
- Um gráfico do histórico de preços ao longo do tempo
- Uma tabela com o preço mais recente em cada loja onde comprou esse produto, do mais barato para o mais caro
- Uma opção para mudar o nome do produto (ver abaixo)

## Preço por kg ou litro

Quando a linha do talão indica o tamanho da embalagem (por exemplo 500g ou 1L), a aplicação mostra também o preço por kg ou litro junto ao preço pago. A verificação de preços do talão faz o mesmo.

- Toque em **Por kg** ou **Por litro** por cima do gráfico para comparar pelo preço unitário (disponível quando todas as compras têm tamanho conhecido).
- **Outros tamanhos de embalagem** mostra o mesmo produto noutros formatos, do mais barato por kg ou litro para o mais caro, para ver se a embalagem maior compensou.

O tamanho é lido do texto do talão. Se não for claro, não é mostrado o preço unitário, e vale sempre a pena olhar para o talão.

## Pesquisar o histórico de preços de um produto

O separador Análise só lista os produtos com maiores variações — aqueles cujo preço mais mudou.
Para consultar **qualquer** produto que já tenha digitalizado, aceda a **Definições → Dados de referência → Produtos** e
use a caixa de pesquisa (por ex., pesquise «azeite»). Toque num resultado para ver o mesmo gráfico do histórico de preços e
a comparação da loja mais barata, mesmo para um produto que só comprou uma ou duas vezes — este ecrã não tem
um número mínimo de compras, por isso um produto novo aparece logo que o primeiro talão com ele é
digitalizado.

## Gerir os nomes dos produtos

A aplicação atribui automaticamente um nome curto e limpo a cada produto (por ex., «PIWO TYSKIE 0,5L 4,7%» → «Tyskie Piwo»). Pode corrigir ou personalizar estes nomes.

### Mudar o nome de um produto

Toque em qualquer linha de produto na secção da inflação e depois na opção de mudar o nome. Introduza o nome que prefere e guarde. Isto só afeta a forma como o produto é apresentado — o histórico de preços subjacente mantém-se.

### Gerir todos os produtos

Aceda a **Definições → Dados de referência → Produtos** para ver todos os produtos acompanhados. A partir daqui, pode:

- **Ver o histórico de preços e a loja mais barata** de qualquer produto (toque numa linha)
- **Mudar o nome** de qualquer produto (toque no ícone de lápis numa linha)
- **Juntar** várias variantes de um produto numa só (prima longamente para selecionar e toque em Juntar) — útil quando o mesmo produto aparece com nomes ligeiramente diferentes
- **Repor** o nome original de um produto personalizado (toque no ícone de repor numa linha cujo nome foi alterado)

### Juntar produtos

Se vir «Mleko 3.2%» e «Mleko Łaciate» em separado, mas forem o mesmo produto, selecione ambos, toque em Juntar e introduza o nome canónico que pretende. Todo o histórico de preços dos dois nomes passa a ficar reunido sob esse único nome.

## Obter mais dados

O índice precisa de pelo menos 3 produtos com compras tanto no período base como no atual. Se vir a mensagem «Digitalize alguns talões para ver a sua inflação», continue a digitalizar talões ao longo do tempo — o índice aparece automaticamente quando houver dados suficientes.

Só os talões digitalizados com a câmara (OCR) contribuem para o índice. As despesas introduzidas manualmente e as importações bancárias não incluem linhas de artigos por produto.

## Preços da comunidade — onde é mais barato

**Onde é mais barato** (Análise → Índice de inflação pessoal → o banner da comunidade) é **gratuito para todos**. Compara o preço de um produto entre lojas usando preços anónimos de talões que outros compradores escolheram partilhar.

- É **opcional**: ative **Definições → Dados e relatórios → Partilhar preços anónimos** para contribuir. Pode consultar os preços da comunidade em qualquer caso. Depois de guardar um talão digitalizado, a aplicação pode propor-lho uma vez.
- Um preço só aparece depois de **vários compradores diferentes** o terem confirmado, por isso um único talão nunca define o preço de uma loja. O ecrã mostra isto como, por exemplo, «5+ compradores».
- É por isso que uma loja ou um produto podem ainda não aparecer — simplesmente ainda não foram confirmados por pessoas suficientes. Os preços aparecem ao fim de algumas semanas de dados.
- Nada pode ser associado a si: só são guardados o produto, a zona da loja e o preço — nunca o seu nome, a sua conta nem a sua localização exata.

## Privacidade

Todo o histórico de preços fica guardado na sua conta, no servidor. Não é partilhado entre contas nem usado para construir qualquer catálogo de produtos partilhado. Se eliminar a sua conta, todo o histórico de preços é eliminado com ela. A única exceção são os preços anónimos da comunidade, opcionais, descritos acima.
