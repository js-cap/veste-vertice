# Plano de Migração: Design do Figma para Blocos EDS

## Visão geral
O objetivo é transformar o design da loja de roupas e acessórios no Figma em blocos do Edge Delivery Services para o site **veste-vertice**. O site usa o Universal Editor para autoria.

**Sim, dá para seguir com a implementação dos blocos agora.** Código, estilos, modelos de conteúdo e páginas de exemplo são feitos no ambiente local, então nada disso depende do AEM Author. Quando o AEM Author terminar de sair da hibernação, dá para testar a autoria no Universal Editor. Esse teste fica como etapa opcional no fim.

**Origem no Figma**
- Arquivo: *Loja de Roupas e Acessórios – Design (cópia)*
- Link: https://www.figma.com/design/OcNSsxlCqIYm8z5Yv5Lcre/Loja-de-Roupas-e-Acessórios-–-Design--cópia-?node-id=1-2
- Ponto de partida: nó `1-2`, a página ou frame do link

**Complementos a ativar.** Você aprovou os dois:
- **Migração do Figma:** lê o design e o conteúdo direto do arquivo do Figma.
- **Desenvolvimento EDS:** ferramentas para criar, testar e revisar os blocos.

**Atenção:** o modo de planejamento está ligado, então ainda não alterei nada. Mude para o modo de execução e eu começo.

## Abordagem
1. **Ativar os complementos.** Atualizo as configurações do projeto com os dois complementos e paro nesse turno. Eles só ficam disponíveis na sua próxima mensagem. Depois disso, mande mais uma mensagem (por exemplo, "continuar") para eu seguir.
2. **Explorar o arquivo do Figma.** Leio o nó `1-2` e listo os frames que ele contém, como Home, Listagem de produtos, Produto e Carrinho. Também vejo se há versões separadas para desktop e mobile. Se houver várias páginas, pergunto quais migrar.
3. **Extrair o design.** Dos frames escolhidos, extraio:
   - tokens de design: cores, fontes, espaçamentos, raios de borda e breakpoints
   - layout: seções, componentes e suas variantes
   - textos em português, mantidos como estão, além de imagens e ícones
4. **Mapear componentes para blocos.** Uso blocos padrão quando houver equivalente:
   - banner principal → hero
   - grades de produtos e categorias → cards
   - faixas promocionais → columns
   - FAQ → accordion
   - newsletter → form

   Quando nada servir, crio um bloco próprio, como um carrossel de produtos. Componentes parecidos viram variantes do mesmo bloco.
5. **Construir os blocos.** Cada bloco ganha código, estilos e modelo de conteúdo para o Universal Editor. Os estilos começam pelo mobile e se ajustam em 600, 900 e 1200 px de largura.
6. **Estilos globais.** Aplico os tokens do Figma e as fontes ao site todo. Se o design tiver cabeçalho e rodapé, construo os dois também.
7. **Conteúdo de exemplo.** Crio páginas locais de exemplo com o conteúdo do Figma usando os novos blocos, para você revisar no preview.
8. **Comparar com o design.** Comparo o preview com os frames do Figma e ajusto espaçamento, tipografia e cores.
9. **Validar.** Verifico o padrão de código, os modelos do Universal Editor e a acessibilidade: hierarquia de títulos e texto alternativo nas imagens.
10. **Testar no Universal Editor (opcional).** Quando o AEM Author estiver ativo e você pedir, testo a autoria dos blocos lá. Isso não é necessário para concluir a implementação.

## Escopo e cuidados
- Todas as alterações são só locais. Nada é enviado ao AEM Author ou ao Document Authoring, e nada é publicado em preview ou live sem um pedido seu.
- Enquanto o AEM Author estiver hibernando, não faço nenhuma leitura nem escrita nele.
- Não faço commit nem push de código sem um pedido seu.
- Só apago arquivos se o seu pedido exigir.

## Checklist
- [x] Receber o link do Figma
- [x] Confirmar que a implementação pode seguir com o AEM Author ainda hibernando
- [ ] Ativar os complementos de migração do Figma e de desenvolvimento EDS nas configurações do projeto
- [ ] Na sua próxima mensagem, confirmar que os complementos estão disponíveis
- [ ] Ler o nó `1-2`, listar os frames e confirmar com você quais migrar
- [ ] Extrair os tokens de design (cores, fontes, espaçamentos, raios, breakpoints)
- [ ] Extrair layout, componentes e conteúdo dos frames escolhidos
- [ ] Mapear os componentes para blocos padrão ou próprios e nomear as variantes
- [ ] Construir código, estilos e modelo do Universal Editor de cada bloco
- [ ] Regerar os arquivos combinados de modelos de conteúdo
- [ ] Aplicar os tokens e as fontes aos estilos globais
- [ ] Construir cabeçalho e rodapé, se estiverem no design
- [ ] Criar as páginas de exemplo com os novos blocos
- [ ] Comparar o preview com os frames do Figma e corrigir as diferenças
- [ ] Validar o padrão de código, os modelos do Universal Editor e a acessibilidade
- [ ] Resumir os blocos criados e o que mudou (só no ambiente local)
- [ ] (Opcional, depois que o AEM Author estiver ativo) Testar a autoria no Universal Editor
