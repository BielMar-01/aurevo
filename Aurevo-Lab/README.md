# Aurevo Lab | Caderno de testes

Com Node 22 ou 24 na pasta extraída, execute `node server.cjs 43180` e abra http://127.0.0.1:43180/ no computador. Se já estiver rodando, basta abrir o endereço. Para prévia simples, abra index.html. Comparação e PWA exigem servidor.

## Roteiro para Gabriel e Claude Code

1. Recolha o menu no cabeçalho, recarregue e expanda novamente. Até 1000 px use Menu na barra inferior ou o botão superior. Abra Índice e pesquise uma tela.
2. Em /#/lab confira as 82 telas, mude o estado da página Hoje e restaure o cenário inicial. A data de referência é 15 de dezembro de 2026.
3. Alterne entre Ana, Bruno e Carla. Crie uma tarefa, conclua um hábito, marque compras e simule uma despesa. Recarregue e confira o perfil. Criança e administração têm telas próprias.
4. Em /comparar.html compare 360, 390, 768 e 1440 px. O teste mede largura e título. Confira também diálogos, teclado, contraste e rolagem manualmente.
5. Para PWA, use localhost ou HTTPS. Com Android e ADB já configurado por USB, execute `adb reverse tcp:43180 tcp:43180`, abra http://localhost:43180 no Chrome do aparelho, instale pelo menu e teste uma reabertura em modo avião após o cache ficar pronto. Cada origem mantém dados locais independentes.
6. Para o app de teste, abra android no Android Studio mantendo a estrutura da pasta. Use JDK 17 e SDK 35. Em android execute `.\gradlew.bat assembleDebug`. Saída prevista em app/build/outputs/apk/debug/app-debug.apk. O WebView usa os arquivos locais da pasta pai. É uma alternativa para testes isolados. Mantenha a TWA de produção separada. Compilação e validação física pendentes.

## Escopo

rotas.json relaciona as telas. app.js contém o núcleo e lab.js a navegação e simulações. journal.css e lab.css definem o visual. Preserve os SVGs e licenças. Após mudanças rode `node verify.cjs` e `node build.cjs` para verificar os modelos e atualizar o cache. Ao atualizar uma PWA instalada, reabra após a ativação do novo cache.

Os dados são fictícios. Use apenas valores de teste. Login, pagamentos, importações, convites e integrações são simulações. Há ações ilustrativas e exemplos de rotas dinâmicas. O mock não sincroniza com o Aurevo nem representa todas as regras de negócio.
