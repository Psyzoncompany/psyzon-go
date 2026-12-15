# Conexão MCP do Psyzon GO

Servidor publicado em `https://psyzon-go.vercel.app/api/mcp`.

Em Configurações, abra **Conexões de IA** para consultar e remover os acessos autorizados. A autorização usa a mesma conta Google do site, vale por 1 ano (365 dias) e permite apenas consultas. Remover uma conexão invalida seus tokens de acesso e renovação.

## Conectar no Codex

```sh
codex mcp add psyzon-go --url https://psyzon-go.vercel.app/api/mcp --oauth-resource https://psyzon-go.vercel.app/api/mcp
codex mcp login psyzon-go
```

Entre com sua conta e selecione **Permitir consultas**. Reabra a conversa para carregar as ferramentas do novo servidor. Outros clientes MCP com suporte a Streamable HTTP e OAuth podem usar o mesmo endereço.

## Consultas disponíveis

Pedidos, clientes, contas abertas, movimentações registradas, comparativos mensais, costureiras, materiais, notas, afazeres, DTF, prioridades e custos por pedido. As consultas financeiras respeitam a configuração da Psyzon AI. A consulta do Mercado Pago também depende das permissões da integração existente.

As 16 ferramentas reutilizam os serviços atuais. Para produção, use `get_orders`, que considera as quantidades sincronizadas do checklist. `get_production_plan` aguarda a correção dessa sincronização antes de ser disponibilizada pelo MCP.

## Autorização e testes

OAuth com registro dinâmico de clientes públicos, código de autorização de uso único, PKCE S256, vínculo ao recurso MCP, tokens de acesso de uma hora e renovação rotativa. Somente os hashes dos códigos e tokens são guardados na coleção administrativa `mcpSecurity`. As consultas verificam usuário, revogação, restauração de backup, configurações da IA e limites de uso. Não existe argumento para escolher outro usuário.

`npm run test:mcp` inicia os emuladores locais de autenticação e Firestore. Os testes recusam execução fora desses emuladores. Verificam o protocolo com o cliente oficial MCP, isolamento de contas, argumentos inválidos, recusa de alterações, PKCE, repetição de códigos, renovação e remoção do acesso.

As ações que alteram dados continuam disponíveis somente nos fluxos existentes do site. Uma etapa futura pode expô-las mediante prévia e confirmação explícita.
