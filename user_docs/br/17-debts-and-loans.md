# Dívidas e empréstimos

> Registre o dinheiro que você empresta e o que pega emprestado. Veja quem deve a você, a quem você deve, registre pagamentos e acompanhe os vencimentos — tudo integrado às suas despesas e receitas.

## Visão geral

O recurso Dívidas e empréstimos permite acompanhar dois tipos de obrigações financeiras:

![Tela Dívidas e empréstimos com dinheiro emprestado a outros e dinheiro que você pegou emprestado](../img/debts.jpg)

- **Dinheiro emprestado a outros** — dinheiro que você deu a alguém (registrado como despesa marcada como dívida)
- **Dinheiro que você pegou emprestado** — dinheiro que alguém deu a você (registrado como receita marcada como dívida)

Os pagamentos funcionam do mesmo jeito:
- Quando alguém **paga você**, isso é registrado como receita vinculada à despesa original da dívida
- Quando **você paga** alguém, isso é registrado como despesa vinculada à receita original da dívida

O status da dívida é calculado automaticamente:
- **Ativa** — ainda há saldo em aberto
- **Paga** — a dívida foi totalmente quitada
- **Atrasada** — o vencimento já passou e ainda há saldo em aberto

## Criar uma dívida

O jeito mais rápido de adicionar uma dívida é pela tela **Dívidas e empréstimos**:

1. Abra a tela **Dívidas e empréstimos** (pelo widget do Painel ou pelas Configurações)
2. Toque no botão **+** no canto inferior direito
3. Escolha **Emprestar dinheiro** ou **Pegar dinheiro emprestado**
4. Preencha o valor, a descrição, o nome da pessoa e, se quiser, o vencimento
5. Toque em **Salvar**

Você também pode criar dívidas manualmente pelos formulários de despesa ou de receita (veja abaixo).

## Emprestar dinheiro

### Passo a passo

1. Vá em **Transações** e toque no botão **+**
2. Selecione **Entrada manual**
3. Digite o **valor** que você está emprestando
4. Digite uma **descrição** (por exemplo, “Empréstimo para o João”)
5. Ative a opção **Emprestar dinheiro**
6. Digite o **nome da pessoa** — para quem você está emprestando
7. Se quiser, defina um **vencimento** — quando você espera receber o dinheiro de volta
8. Toque em **Salvar despesa**

A despesa será marcada como dívida e aparecerá na tela Dívidas e empréstimos.

> **Observação:** O valor afeta o saldo da carteira como uma despesa comum (dinheiro saindo).

## Pegar dinheiro emprestado

### Passo a passo

1. Vá em **Transações**, mude para a aba **Receitas** e toque em **+**
2. Digite o **valor** que você está pegando emprestado
3. Digite uma **descrição** (por exemplo, “Empréstimo da Maria”)
4. Ative a opção **Pegar dinheiro emprestado**
5. Digite o **nome da pessoa** — de quem você está pegando emprestado
6. Se quiser, defina um **vencimento** — quando você precisa devolver
7. Toque em **Salvar receita**

A receita será marcada como dívida e aparecerá na tela Dívidas e empréstimos.

> **Observação:** O valor afeta o saldo da carteira como uma receita comum (dinheiro entrando).

## Registrar um pagamento

### Quando alguém paga você (dinheiro que você emprestou)

1. Abra a **despesa** original (o empréstimo que você fez)
2. Toque em **Registrar pagamento**
3. Você será levado a um novo formulário de receita, já preenchido com o nome da pessoa e a moeda
4. Digite o **valor do pagamento** (pode ser parcial)
5. Toque em **Salvar receita**

### Quando você paga alguém (dinheiro que você pegou emprestado)

1. Abra a **receita** original (o empréstimo que você recebeu)
2. Toque em **Registrar pagamento**
3. Você será levado a um novo formulário de despesa, já preenchido com o nome da pessoa e a moeda
4. Digite o **valor do pagamento** (pode ser parcial)
5. Toque em **Salvar despesa**

> **Dica:** Você pode registrar vários pagamentos parciais. O saldo restante é atualizado automaticamente.

## Tela Dívidas e empréstimos

Acesse a tela Dívidas e empréstimos em **Configurações > Dívidas e empréstimos**, ou tocando no widget de dívidas no Painel.

### Cartões de resumo

No topo da tela, dois cartões de resumo mostram:
- **Devem a você** — o total que os outros ainda devem a você (em verde)
- **Você deve** — o total que você ainda deve aos outros (em vermelho)

Os valores são convertidos automaticamente para sua moeda base com as cotações atuais.

### Abas

Alterne entre duas visualizações:
- **Dinheiro emprestado a outros** — dívidas em que você emprestou dinheiro a alguém
- **Dinheiro que você pegou emprestado** — dívidas em que você pegou dinheiro emprestado de alguém

### Filtros

Filtre as dívidas por status:
- **Todas** — mostra todas as dívidas
- **Ativas** — só dívidas com saldo em aberto
- **Atrasadas** — só dívidas com o vencimento já passado
- **Pagas** — só dívidas totalmente quitadas

### Cartão da dívida

Cada dívida mostra:
- **Nome da pessoa** — com quem é a dívida
- **Descrição** — a que se refere a dívida
- **Selo de status** — Ativa (azul), Atrasada (vermelho) ou Paga (verde)
- **Valor original** — o valor inicial da dívida, na moeda original
- **Valor restante** — quanto ainda falta pagar
- **Barra de progresso** — indicação visual do andamento do pagamento (porcentagem)
- **Vencimento** — quando a dívida vence (se tiver sido definido)

Toque em um cartão de dívida para ver todos os detalhes da despesa ou receita, onde você pode registrar pagamentos.

## Parcelamentos (BNPL)

Uma compra paga em parcelas — Klarna, PayPo, parcelamento sem juros na loja — pode ser acompanhada como **parcelamento**. O cartão **Parcelamentos** fica na tela Dívidas e empréstimos, abaixo dos cartões de resumo.

1. Toque em **Adicionar parcelamento** no cartão (ou **+** → **Parcelamento**)
2. Informe a loja ou nome, o valor total, a moeda e o número de parcelas
3. Escolha a frequência (a cada N meses ou semanas) e a data da primeira parcela
4. Se quiser, escolha uma categoria e toque em **Criar parcelamento**

Ao criar, nada é registrado. Cada linha mostra quantas parcelas foram pagas, o valor e a data da próxima e quanto falta; o topo do cartão mostra o que vence nos próximos 30 dias.

Abra um parcelamento para ver todas as parcelas. **Pagar a próxima parcela** marca a próxima como paga e a registra como despesa com a data de hoje, na categoria do parcelamento. **Cancelar parcelamento** ignora as parcelas não pagas; as despesas já registradas continuam. Leitores de uma conta compartilhada veem os parcelamentos, mas não podem alterá-los. As parcelas recebem os mesmos lembretes das dívidas — 3 dias antes e no dia seguinte ao vencimento — e tocar no lembrete abre o parcelamento. No computador, o parcelamento e o formulário abrem em uma janela sobre a tela de dívidas.

**Corrigir um engano.** **Desfazer** na última parcela paga a deixa em aberto novamente e remove a despesa lançada; se você alterou essa despesa depois, escolhe se quer mantê-la. **Editar plano** muda o nome, a categoria e as datas e valores das parcelas em aberto; o total do plano segue os valores e as parcelas pagas ficam bloqueadas. Ao excluir uma despesa lançada por uma parcela, o app pergunta se deve reabri-la; você também pode fazer isso depois pelo plano.

**Quitação antecipada.** Se você pagou as parcelas restantes em uma única transferência, abra o plano e toque em **Quitar o restante**. O valor começa com o que falta; altere-o se houve desconto ou taxa, confira a data e toque em **Registrar quitação**. Uma única despesa é registrada, todas as parcelas em aberto passam a pagas e o plano é encerrado, então os lembretes param. Se já existe uma despesa desse valor (uma transferência importada, por exemplo), selecione-a e toque em **Vincular e encerrar o plano**, e nada é registrado duas vezes. **Desfazer** na última parcela da quitação reabre todas; a despesa vinculada permanece. Só é possível quitar todo o restante de uma vez.

## Empréstimos bancários e financiamentos

Um financiamento imobiliário, de carro ou empréstimo pessoal tem uma tela própria, **Empréstimos e financiamentos**: pelo botão na tela de dívidas e empréstimos ou em **Todos os recursos**.

1. Toque em **Adicionar empréstimo**
2. Informe nome, valor, moeda, taxa anual, prazo em meses, data de liberação e dia de pagamento
3. Opcionalmente, o **texto do pagamento no banco**: despesas cujo estabelecimento ou descrição o contenha marcam as parcelas como pagas

Você vê quanto falta, a parte já paga, os juros pagos, a próxima parcela, a data de quitação e o cronograma completo. Informe um **pagamento extra por mês** para ver quanto antes terminaria e quanto de juros economizaria.

**Se sua taxa mudar**, abra o empréstimo e, em **Mudanças de taxa**, informe a nova taxa e a data a partir da qual ela vale, escolha se o banco mantém o prazo ou a parcela e toque em **A taxa mudou**. As parcelas até essa data continuam como estavam; a primeira depois dela usa a nova taxa. Você vê como mudou a parcela ou a data final. A taxa no formulário é a inicial: se você já a substituiu pela nova, restaure antes a original.

**Depois de amortizar**, abra o empréstimo e, em **Amortizações antecipadas**, informe o valor e a data, escolha **Encurtar o prazo** ou **Reduzir a parcela** e toque em **Amortizei**. O cronograma é recalculado a partir dessa data e cada registro mostra os juros e meses economizados. Se houver uma despesa com o mesmo valor, você pode vinculá-la; ela não marca nenhuma parcela como paga.

O cronograma é uma estimativa para parcelas fixas pagas em dia. Se os números do banco forem diferentes, use **Ajustar ao saldo do banco**: informe o saldo do banco e o restante é recalculado. Empréstimos precisam de internet. Adicionar um não registra nenhuma despesa.

## Lembretes por notificação

Quando uma dívida tem vencimento, o app envia notificações automáticas para você não perder o controle:

- **3 dias antes do vencimento** — um lembrete antecipado: “Dívida vence em 3 dias: João”
- **No dia seguinte ao vencimento** — um alerta de atraso: “Dívida atrasada: João”
- **7 e 30 dias após o vencimento** — um novo lembrete se ainda houver dinheiro pendente. Depois do segundo, o app para de avisar.

Na tela de dívidas, **Lembrar mais tarde** em uma dívida atrasada adia os lembretes por 3 dias, uma semana ou um mês; nesse dia você recebe um lembrete. **Desativar lembretes** silencia uma dívida até você ativar de novo. Enquanto a pausa por ausência estiver ativa, as repetições de 7 e 30 dias são puladas. As duas configurações precisam de internet.

As notificações vão para quem registrou a dívida (o titular da dívida), não para a outra pessoa.

Para ativar ou desativar esses lembretes, vá em **Configurações → Notificações e integrações → Lembretes de dívidas**.

## Widget do Painel

O widget Dívidas e empréstimos fica sempre visível no Painel (quando ativado nas configurações de widgets):

- **Quando você tem dívidas:** mostra os totais “Devem a você” e “Você deve”, além de um botão **+** para abrir rapidamente a tela Dívidas e empréstimos
- **Quando você não tem dívidas:** mostra um estado vazio com o botão **Adicionar dívida** para começar

Toque no widget para ir direto para a tela Dívidas e empréstimos.

## Várias moedas

As dívidas podem estar em qualquer moeda suportada. Os totais de resumo no Painel e na tela de dívidas são convertidos automaticamente para sua moeda base com cotações em tempo real. Os cartões de cada dívida sempre mostram os valores na moeda original.

## Perguntas frequentes

- **P: Posso emprestar dinheiro em uma moeda e receber o pagamento em outra?**
  **R:** Os pagamentos são registrados na mesma moeda da dívida original, para garantir um acompanhamento preciso.

- **P: Emprestar dinheiro afeta meu orçamento?**
  **R:** Sim. Emprestar é registrado como despesa e pegar emprestado como receita. Os dois afetam o saldo da carteira e o acompanhamento do orçamento como qualquer outra transação.

- **P: Posso editar uma dívida depois de criá-la?**
  **R:** Sim. Toque na dívida para ver os detalhes e use o botão Editar. Você pode alterar a descrição, o nome da pessoa e o vencimento.

- **P: O que acontece quando uma dívida é totalmente quitada?**
  **R:** O status muda automaticamente para “Paga” e a barra de progresso mostra 100%. A dívida continua no histórico para consulta.

- **P: Como excluo uma dívida?**
  **R:** Abra os detalhes da dívida e toque em Excluir. Lembre-se de que isso também exclui a despesa ou receita associada.

---

*Veja também: [Despesas e receitas](./03-expenses-and-income.md) | [Carteira e câmbio](./10-wallet-and-exchange.md)*
