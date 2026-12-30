# ============================================================
#  PROJETO MOTO 1 — gerar APK Android de verdade
#  Compila com aapt2 + javac + d8 + zipalign + apksigner.
#  Se faltar JDK/Android SDK, baixa automaticamente para tools\.
#  Saída: ..\downloads\PROJETO-MOTO-1.apk
# ============================================================
[CmdletBinding()]
param(
  [string]$Output = ""
)
$ErrorActionPreference = "Stop"

$ScriptDir = $PSScriptRoot
if (-not $ScriptDir) { $ScriptDir = (Get-Location).Path }
$RepoRoot  = (Resolve-Path (Join-Path $ScriptDir "..")).Path
if (-not $Output) { $Output = Join-Path $RepoRoot "downloads\PROJETO-MOTO-1.apk" }
$Tools     = Join-Path $RepoRoot "tools"
$BuildDir  = Join-Path $ScriptDir "build\manual"
$SdkDir    = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $Tools "android-sdk" }

function Find-Java {
  $cands = @()
  if ($env:JAVA_HOME) { $cands += (Join-Path $env:JAVA_HOME "bin\java.exe") }
  $local = Join-Path $Tools "jdk17"
  if (Test-Path $local) { Get-ChildItem $local -Directory | ForEach-Object { $cands += (Join-Path $_.FullName "bin\java.exe") } }
  foreach ($base in @("C:\Program Files\Eclipse Adoptium", "C:\Program Files\Java")) {
    if (Test-Path $base) { Get-ChildItem $base -Directory -ErrorAction SilentlyContinue | ForEach-Object { $cands += (Join-Path $_.FullName "bin\java.exe") } }
  }
  $c = Get-Command java -ErrorAction SilentlyContinue
  if ($c) { $cands += $c.Source }
  foreach ($p in $cands) { if ($p -and (Test-Path $p)) { return $p } }
  return $null
}

function Ensure-Jdk {
  $java = Find-Java
  if ($java) { return $java }
  Write-Host "[1/6] Baixando JDK 17 (Temurin)..." -ForegroundColor Cyan
  New-Item -ItemType Directory -Force -Path $Tools | Out-Null
  $zip = Join-Path $Tools "jdk17.zip"
  Download-File "https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse" $zip
  $dest = Join-Path $Tools "jdk17"
  Expand-Archive -Force $zip $dest
  $java = Find-Java
  if (-not $java) { throw "JDK nao encontrado apos download." }
  return $java
}

function Download-File($url, $out) {
  if (Test-Path $out) { return }
  $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
  if ($curl) { & $curl.Source -sL --retry 3 -o $out $url }
  else { Invoke-WebRequest $url -OutFile $out }
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path $out)) { throw "Falha no download de $url" }
}

function Ensure-Sdk($javaExe) {
  $jar = Join-Path $SdkDir "platforms\android-34\android.jar"
  $bt  = Join-Path $SdkDir "build-tools\34.0.0\aapt2.exe"
  if ((Test-Path $jar) -and (Test-Path $bt)) { return }
  Write-Host "[2/6] Baixando platform 34 + build-tools 34 (oficial Google)..." -ForegroundColor Cyan
  New-Item -ItemType Directory -Force -Path $Tools | Out-Null
  $btZip = Join-Path $Tools "build-tools34.zip"
  $plZip = Join-Path $Tools "platform34.zip"
  Download-File "https://dl.google.com/android/repository/build-tools_r34-windows.zip" $btZip
  Download-File "https://dl.google.com/android/repository/platform-34-ext12_r01.zip" $plZip

  $btTmp = Join-Path $Tools "bt34-extract"
  $plTmp = Join-Path $Tools "platform34-extract"
  if (-not (Get-ChildItem -Recurse $btTmp -Filter "aapt2.exe" -ErrorAction SilentlyContinue)) {
    Expand-Archive -Force $btZip $btTmp
  }
  if (-not (Get-ChildItem -Recurse $plTmp -Filter "android.jar" -ErrorAction SilentlyContinue)) {
    Expand-Archive -Force $plZip $plTmp
  }

  # Copia SO o necessario (a platform inteira tem milhares de arquivos e demora muito)
  $aapt2src = Get-ChildItem -Recurse $btTmp -Filter "aapt2.exe" | Select-Object -First 1
  if (-not $aapt2src) { throw "aapt2.exe nao encontrado no build-tools baixado." }
  $btDest = Join-Path $SdkDir "build-tools\34.0.0"
  New-Item -ItemType Directory -Force -Path $btDest | Out-Null
  $btSrcDir = $aapt2src.Directory.FullName
  foreach ($f in @("aapt2.exe","zipalign.exe","d8.bat","apksigner.bat")) {
    $p = Join-Path $btSrcDir $f
    if (Test-Path $p) { Copy-Item -Force $p (Join-Path $btDest $f) }
  }
  $libSrc = Join-Path $btSrcDir "lib"
  if (Test-Path $libSrc) {
    New-Item -ItemType Directory -Force -Path (Join-Path $btDest "lib") | Out-Null
    Copy-Item -Recurse -Force (Join-Path $libSrc "*") (Join-Path $btDest "lib")
  }

  $jarsrc = Get-ChildItem -Recurse $plTmp -Filter "android.jar" | Select-Object -First 1
  if (-not $jarsrc) { throw "android.jar nao encontrado na platform baixada." }
  $plDest = Join-Path $SdkDir "platforms\android-34"
  New-Item -ItemType Directory -Force -Path $plDest | Out-Null
  Copy-Item -Force $jarsrc.FullName (Join-Path $plDest "android.jar")

  if (-not (Test-Path $jar)) { throw "android.jar nao instalado. Verifique sua conexao e rode de novo." }
}

$javaExe = Ensure-Jdk
$env:JAVA_HOME = Split-Path (Split-Path $javaExe)
Write-Host "Java: $javaExe"
Ensure-Sdk $javaExe

$JdkBin   = Split-Path $javaExe
$javac    = Join-Path $JdkBin "javac.exe"
$jarExe   = Join-Path $JdkBin "jar.exe"
$keytool  = Join-Path $JdkBin "keytool.exe"
$androidJar = Join-Path $SdkDir "platforms\android-34\android.jar"
$btDir    = Join-Path $SdkDir "build-tools\34.0.0"
if (-not (Test-Path $btDir)) { $btDir = (Get-ChildItem (Join-Path $SdkDir "build-tools") -Directory | Select-Object -Last 1).FullName }
$aapt2    = Join-Path $btDir "aapt2.exe"
$d8       = Join-Path $btDir "d8.bat"
$zipalign = Join-Path $btDir "zipalign.exe"
$apksigner= Join-Path $btDir "apksigner.bat"

Write-Host "[3/6] Preparando assets (o jogo dentro do APK)..." -ForegroundColor Cyan
Remove-Item -Recurse -Force $BuildDir -ErrorAction SilentlyContinue
$assetsGame = Join-Path $BuildDir "assets\game"
New-Item -ItemType Directory -Force -Path $assetsGame | Out-Null
foreach ($d in @("css","js","vendor","icons","assets")) {
  $src = Join-Path $RepoRoot $d
  if (Test-Path $src) { Copy-Item -Recurse -Force $src (Join-Path $assetsGame $d) }
}
foreach ($f in @("game.html","index.html","manifest.webmanifest","sw.js")) {
  $src = Join-Path $RepoRoot $f
  if (Test-Path $src) { Copy-Item -Force $src (Join-Path $assetsGame $f) }
}
# remove lixo que nao deve ir pro APK
Get-ChildItem -Recurse -Force $assetsGame -Include "*.map" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
# sobras .glb diretas em assets\sketchfab (os modelos-base usam models\<slug>\scene.gltf em runtime);
# ATENCAO: os .glb de assets\sketchfab\models\ (lote 2 + 15 carros nomeados) SAO usados em runtime — NAO apagar!
Get-ChildItem -Force (Join-Path $assetsGame "assets\sketchfab") -Filter "*.glb" -File -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue

Write-Host "[4/6] Compilando recursos e codigo..." -ForegroundColor Cyan
$resDir = Join-Path $ScriptDir "app\src\main\res"
$manifest = Join-Path $ScriptDir "app\src\main\AndroidManifest.xml"
$resZip = Join-Path $BuildDir "res.zip"
& $aapt2 compile --dir $resDir -o $resZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile falhou" }

$unsigned = Join-Path $BuildDir "app-unsigned.apk"
& $aapt2 link -o $unsigned -I $androidJar --manifest $manifest --auto-add-overlay --min-sdk-version 26 --target-sdk-version 34 -A (Join-Path $BuildDir "assets") -R $resZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 link falhou" }

$classes = Join-Path $BuildDir "classes"
New-Item -ItemType Directory -Force -Path $classes | Out-Null
$srcJava = Join-Path $ScriptDir "app\src\main\java\com\projetomoto1\app\MainActivity.java"
& $javac -source 17 -target 17 -classpath $androidJar -d $classes $srcJava
if ($LASTEXITCODE -ne 0) { throw "javac falhou" }

$dexDir = Join-Path $BuildDir "dex"
New-Item -ItemType Directory -Force -Path $dexDir | Out-Null
& $d8 --release --min-api 26 --output $dexDir (Join-Path $classes "com\projetomoto1\app\MainActivity.class")
if ($LASTEXITCODE -ne 0) { throw "d8 falhou" }

Write-Host "[5/6] Empacotando, alinhando e assinando..." -ForegroundColor Cyan
Push-Location $dexDir
& $jarExe uf $unsigned "classes.dex"
Pop-Location
if ($LASTEXITCODE -ne 0) { throw "jar uf falhou" }

$aligned = Join-Path $BuildDir "app-aligned.apk"
& $zipalign -f -p 4 $unsigned $aligned
if ($LASTEXITCODE -ne 0) { throw "zipalign falhou" }

# Chave persistente FORA da pasta de build: recompilar nao troca a assinatura
$keystore = Join-Path $ScriptDir "debug.keystore"
if (-not (Test-Path $keystore)) {
  & $keytool -genkeypair -keystore $keystore -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=ProjetoMoto1,C=BR" | Out-Null
}

$outDir = Split-Path $Output
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
& $apksigner sign --ks $keystore --ks-pass pass:android --key-pass pass:android --out $Output $aligned
if ($LASTEXITCODE -ne 0) { throw "apksigner sign falhou" }

Write-Host "[6/6] Verificando assinatura..." -ForegroundColor Cyan
& $apksigner verify --verbose $Output | Select-Object -First 4

$size = [math]::Round((Get-Item $Output).Length/1MB,2)
Write-Host ""
Write-Host "APK GERADO COM SUCESSO!" -ForegroundColor Green
Write-Host "  $Output  ($size MB)"
Write-Host "Instale no celular com:  adb install `"$Output`"" -ForegroundColor DarkCyan
