# Prompt: login por OAuth no MCP da Aurevo

Contexto: o Aurevo (C:\Projetos\aurevo, apps/web em Next.js, Supabase, Vercel) tem um servidor MCP em apps/web/src/app/api/mcp/route.ts e uma API em /api/v1, hoje só com token pessoal "aur_..." (leia docs/tech/api-e-mcp.md, docs/tech/seguranca.md e apps/web/src/lib/server/ai-api.ts). O ChatGPT e o site do Claude só conectam por OAuth. Objetivo: adicionar login por OAuth 2.1 ao MCP, mantendo o token pessoal funcionando para Claude Code e Cursor.

Requisitos:
1. Padrão MCP de autorização: o /api/mcp responde 401 com cabeçalho WWW-Authenticate apontando para /.well-known/oauth-protected-resource (RFC 9728), que aponta para o servidor de autorização, com /.well-known/oauth-authorization-server (RFC 8414).
2. Registro dinâmico de clientes (RFC 7591), PKCE obrigatório com S256, só authorization code, sem implicit. Redirect URIs aceitas: as dos clientes registrados (ChatGPT e Claude) e nenhuma outra; sem curinga.
3. Avalie primeiro o OAuth Server nativo do Supabase (Authentication → OAuth Server, Beta). Se atender (registro dinâmico, consentimento próprio, escopos), use-o e documente a escolha em docs/planning/decisoes-e-pendencias.md. Se não, implemente o servidor próprio com tabelas novas (migration nova, RLS, testes): clientes, códigos de autorização (uso único, 60 s), tokens de acesso (1 h) e de renovação (30 dias, rotativos), guardando só o hash SHA-256, como api_tokens.
4. Tela de consentimento em /autorizar (em português, no design system): nome do aplicativo, o que ele poderá fazer, escolha dos alcances (Só ler, Ler e escrever, e à parte Ver o dinheiro, desligado por padrão), botões Permitir e Negar. Exige a pessoa logada; proteja contra CSRF e clickjacking (frame-ancestors none).
5. Mapear o token OAuth aos mesmos alcances e ao mesmo limite de 120 chamadas por minuto, reaproveitando ai_auth e as funções ai_*. Nada de outra pessoa alcançável. O mesmo cabeçalho Bearer passa a aceitar os dois tipos de token.
6. Em Configurações → Conexões com IA, listar os aplicativos conectados por OAuth (nome, alcances, data, último uso) com botão Revogar, que corta o acesso na hora e invalida os tokens de renovação.
7. Segurança: validar redirect_uri exata, state, resource/audience do token igual a /api/mcp, expiração, rotação do token de renovação com detecção de reuso (revoga a família), limites de taxa nos endpoints, nenhum token em log, mensagens de erro sem vazar detalhes. Atualize docs/tech/auditoria-de-seguranca.md.
8. Testes: automáticos para o fluxo completo (registro, autorizar com PKCE, trocar código, chamar tools/list e tools/call, renovar, revogar, reuso de código, redirect inválido, alcance insuficiente). Rode também contra o endpoint real num projeto de teste, nunca com dados reais.
9. Atualize docs/tech/api-e-mcp.md (remova o aviso de que não há OAuth), o OpenAPI e o README.

Entrega: um commit por etapa, build e testes passando. Ao final, liste o que ficou pronto, o que precisa de decisão minha (por exemplo, quais clientes registrar) e como testar no ChatGPT (Configurações → Apps/Conectores → modo desenvolvedor → URL https://aurevo-one-pied.vercel.app/api/mcp) e no Claude.
