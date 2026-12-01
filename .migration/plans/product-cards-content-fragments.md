# Plano: Produtos da Lista de produtos como Content Fragments

## Visão geral
Os produtos do bloco **Lista de produtos** (página Feminino) deixam de ser itens autorados dentro do bloco. Eles passam a ser **Content Fragments** baseados num novo modelo **Produto** (CFM) no AEM Author.

O autor aponta o bloco para uma **pasta do DAM**, e o bloco mostra todos os produtos dessa pasta. Os filtros, a ordenação, a contagem e a paginação continuam iguais.

Decisões já tomadas:
- **Escopo:** só a Lista de produtos. Os cards "Novidades da semana" da home continuam como estão.
- **Seleção dos produtos:** por pasta no DAM.
- **Criação:** direto no AEM Author, pelas APIs. Nada é publicado.
- **Complemento de boas práticas web:** você aprovou ativar. É o primeiro passo da execução.

**Atenção:** o modo de planejamento está ligado. A execução precisa do modo de execução.

## Modelo de Content Fragment "Produto"

| Campo | Tipo | Observação |
|---|---|---|
| `nome` | Texto de uma linha (obrigatório) | Nome exibido no card |
| `preco` | Número (decimal) | Ex.: 289.90, exibido como R$ 289,90 |
| `foto` | Referência de conteúdo (imagem do DAM) | Opcional. Sem foto, o card mostra "Foto do produto" |
| `link` | Referência de conteúdo (página) | Página do produto |
| `categoria` | Texto de uma linha | Alimenta o filtro Categoria |
| `tamanhos` | Enumeração múltipla: PP, P, M, G, GG, XG, UN | Alimenta o filtro Tamanho |
| `cor` | Enumeração: terracota, oliva, preto, areia, branco | Alimenta o filtro Cor |
| `ordem` | Número inteiro | Define a ordenação "Mais relevantes" |

## Abordagem

1. **Ativar o complemento modern-web-guidance.** Acrescento-o às configurações do projeto, junto com os dois já ativos, e paro naquele turno. Ele fica disponível na sua mensagem seguinte.

2. **Verificar o AEM Author, só leitura.** Confiro se o ambiente está ativo e se já existem:
   - a configuração `/conf/veste-vertice`
   - o endpoint GraphQL
   - a pasta `/content/dam/veste-vertice`

3. **Configurar Content Fragments no AEM Author** (escrita aprovada por você):
   - Ativar em `/conf/veste-vertice` os recursos "Content Fragment Models" e "GraphQL Persisted Queries".
   - Ligar a pasta `/content/dam/veste-vertice` a essa configuração.

4. **Criar o CFM Produto** com os campos da tabela acima.

5. **Criar a pasta `/content/dam/veste-vertice/produtos/feminino`** e restringi-la ao modelo Produto.

6. **Criar os 12 Content Fragments de exemplo** com os produtos que hoje estão na página Feminino: nome, preço, categoria, tamanhos, cor e ordem.

7. **Criar o acesso aos dados:**
   - um endpoint GraphQL para o site `veste-vertice`
   - uma consulta salva (persisted query) `produtos-por-pasta`, que devolve os produtos de uma pasta

8. **Atualizar o bloco Lista de produtos (código):**
   - Novo campo **Pasta de produtos** no Universal Editor, que seleciona uma pasta do DAM.
   - O bloco busca os produtos pela consulta salva:
     - no Universal Editor, no próprio AEM Author;
     - no site publicado, no AEM Publish;
     - no preview local, num arquivo de dados de exemplo, porque o preview não acessa o AEM.
   - Os produtos autorados dentro do bloco continuam funcionando como alternativa, para não quebrar conteúdo que já existe.
   - O endereço do AEM Publish fica num arquivo de configuração do site.

9. **Atualizar a página Feminino (local):** o bloco passa a apontar para a pasta, e os 12 itens autorados saem da página. Para enviar ao AEM Author, use de novo **Sync → Push ▸ Content**.

10. **Validar:**
    - lint de código, CSS e modelos do Universal Editor
    - filtros, ordenação e paginação no preview
    - conferência de que os fragments e a consulta salva respondem no AEM Author

11. **Commit** numa branch nova (`feat/produtos-content-fragments`). Push só se você pedir.

## Riscos e dependências
- **Site publicado:** os dados dos produtos vêm do AEM Publish. Duas coisas precisam acontecer antes:
  - O AEM Publish precisa permitir chamadas dos domínios `*.aem.page` e `*.aem.live`. Essa configuração (CORS) fica no projeto AEM e é aplicada pelo Cloud Manager, fora deste repositório. Eu deixo o trecho de configuração pronto para quem cuida desse deploy.
  - O modelo, os fragments e a consulta salva precisam ser **publicados**. Só faço isso se você pedir explicitamente.
- **Hibernação:** se o AEM Author voltar a hibernar, os passos 2 a 7 ficam parados até ele acordar.
- **API do modelo:** se a API do AEM não permitir criar o CFM diretamente, crio a estrutura do modelo no repositório do AEM. Aviso antes se precisar mudar de caminho.

## O que muda em cada lugar
- **AEM Author:** configuração, CFM Produto, pasta de produtos, 12 fragments, endpoint GraphQL e consulta salva. Nada é publicado.
- **Ambiente local:** código do bloco, arquivo de configuração, dados de exemplo para o preview e a página Feminino.
- **GitHub:** nada, até você pedir o push.

## Checklist
- [ ] Ativar o complemento modern-web-guidance nas configurações do projeto
- [ ] Confirmar, na sua próxima mensagem, que o complemento está disponível
- [ ] Verificar o AEM Author (só leitura): conf, endpoint GraphQL e pasta do DAM
- [ ] Ativar Content Fragment Models e GraphQL Persisted Queries em `/conf/veste-vertice`
- [ ] Ligar `/content/dam/veste-vertice` à configuração do site
- [ ] Criar o CFM Produto com os campos nome, preco, foto, link, categoria, tamanhos, cor e ordem
- [ ] Criar a pasta `/content/dam/veste-vertice/produtos/feminino`, restrita ao modelo Produto
- [ ] Criar os 12 Content Fragments de exemplo
- [ ] Criar o endpoint GraphQL e a consulta salva `produtos-por-pasta`
- [ ] Testar a consulta salva no AEM Author
- [ ] Adicionar o campo Pasta de produtos ao modelo do bloco e regerar os modelos combinados
- [ ] Implementar a busca dos produtos no bloco (AEM Author, AEM Publish e dados locais), mantendo os itens autorados como alternativa
- [ ] Criar o arquivo de configuração com o endereço do AEM Publish
- [ ] Criar os dados de exemplo para o preview local
- [ ] Atualizar a página Feminino local para usar a pasta
- [ ] Rodar o lint e testar filtros, ordenação e paginação no preview
- [ ] Preparar o trecho de configuração CORS para o deploy do projeto AEM
- [ ] Fazer o commit na branch `feat/produtos-content-fragments`, sem push
- [ ] Resumir o que mudou em cada lugar (AEM Author, ambiente local, GitHub)
