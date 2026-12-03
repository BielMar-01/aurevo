# Aplicativo Android (APK)

O APK é o próprio Aurevo da web dentro de um "invólucro" (TWA, Trusted Web Activity): abre em tela
cheia, com ícone e atalhos, e usa o mesmo site, a mesma conta e o mesmo uso sem internet. **Não há
código do aplicativo para manter**: tudo o que muda no site já chega ao celular. Só se gera um APK novo
quando mudam o ícone, o nome, as cores, o endereço do site ou a versão do invólucro.

- Arquivo servido em `/aurevo.apk` (`apps/web/public/aurevo.apk`); página de download em `/baixar`.
- Configuração: `apps/android/twa-manifest.json` (pacote `app.aurevo.twa`, endereço
  `aurevo-one-pied.vercel.app`).
- Ligação com o site: `apps/web/public/.well-known/assetlinks.json` (impressão digital pública da chave
  de assinatura). Sem ela o aplicativo abriria com a barra de endereço do navegador.

## A chave de assinatura (importante)

Fica **fora do repositório**, na pasta `aurevo-android` do perfil do usuário no Windows
(`aurevo.keystore` e `CHAVE-DO-APLICATIVO.txt`, com a senha). Para gerar um APK, copie o
`aurevo.keystore` também para `apps/android/` (o Git ignora essa pasta). **Faça uma cópia dessa pasta num lugar seguro fora deste
computador.** Sem a chave, nenhuma atualização do APK instala por cima do anterior (a pessoa teria de
desinstalar e instalar de novo), e não dá para publicar na Play Store com o mesmo aplicativo. Nunca
commitar esses arquivos.

## Gerar um APK novo

Ferramentas (já instaladas em `aurevo-android\tools`, na mesma pasta): JDK 17, Android SDK (plataforma 35,
build-tools 35.0.0 e 36.1.0) e o Bubblewrap CLI 1.28.1 (`aurevo-android\bw`).

1. Em `apps/android/twa-manifest.json`, suba `appVersion` e `appVersionCode` (o código só pode crescer).
2. Na pasta `apps/android`, com `JAVA_HOME` e `ANDROID_HOME` apontando para as ferramentas e as
   variáveis `BUBBLEWRAP_KEYSTORE_PASSWORD` e `BUBBLEWRAP_KEY_PASSWORD` com a senha da chave:
   `bubblewrap update --skipVersionUpgrade` e depois `gradlew.bat assembleRelease` (o `bubblewrap build`
   não acha o `gradlew.bat` neste Windows).
3. Alinhar e assinar: `zipalign -p -f 4 app-release-unsigned.apk alinhado.apk` e
   `apksigner sign --ks aurevo.keystore --ks-key-alias aurevo --out aurevo.apk alinhado.apk`
   (build-tools 36.1.0).
4. Copiar para `apps/web/public/aurevo.apk`, subir `version` em `apps/web/src/lib/android-app.ts` e
   publicar.

## Limites e cuidados

- Só Android. No iPhone não existe APK: vale instalar pelo Safari ("Adicionar à Tela de Início").
- Instalar fora da Play Store pede que a pessoa permita "instalar apps desconhecidos" para o navegador.
  O Google Play Protect pode avisar que o aplicativo não é conhecido; é esperado em APK novo e direto.
- O APK é preso ao endereço do site. **Trocar para um domínio próprio exige gerar outro APK** (e a
  pessoa reinstalar).
- Os avisos (push) funcionam pelo navegador Chrome do celular, como no PWA; confirmar num aparelho real.
- Para a Play Store: conta de desenvolvedor (taxa única), mesmo pacote, e um pacote `.aab` em vez de
  `.apk` (`gradlew.bat bundleRelease`), com a assinatura gerenciada pelo Google. Não foi feito.
