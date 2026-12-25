# PROJETO MOTO 1 — App Android (APK)

App nativo mínimo (WebView) que embute o jogo completo (`../game.html` + `css/`, `js/`, `vendor/`)
e serve os arquivos por HTTP local (`127.0.0.1`), para os módulos JS funcionarem sem bloqueio de CORS.

## Gerar o APK

**Opção A — script (recomendado):**

```
build-apk.bat
```

Ele baixa JDK 17 + Android SDK (platform 34/build-tools) para a pasta `tools\` do projeto
caso não encontre, compila com `aapt2 + javac + d8 + zipalign + apksigner` e salva o APK
assinado em `..\downloads\PROJETO-MOTO-1.apk`.

**Opção B — Gradle** (requer Android Studio ou SDK + Gradle):

```
gradle wrapper
gradlew assembleDebug
```

## Instalar no celular

```
adb install ..\downloads\PROJETO-MOTO-1.apk
```

ou copie o APK para o celular e toque no arquivo (permita "fontes desconhecidas" na primeira vez).

- Pacote: `com.projetomoto1.app`
- minSdk 26 (Android 8+) · targetSdk 34
- Orientação: paisagem (sensor)
- O progresso do jogo é salvo no `localStorage` do WebView (por app).
