# baixar-sketchfab.ps1 — baixa/instala os modelos da sketchfab-lista.json (CC Attribution)
#
# Dois modos:
#  1) MANUAL (recomendado, sem token): logado no Sketchfab, baixe cada modelo em
#     "Download 3D Model > glTF" (zip) ou ".glb" e coloque em sketchfab-downloads\<slug>.zip|.glb
#     depois rode:  .\baixar-sketchfab.ps1
#  2) TOKEN: defina $env:SKETCHFAB_API_TOKEN (Sketchfab > Settings > Password & API)
#     e rode:      .\baixar-sketchfab.ps1   (baixa sozinho via API oficial)
#
# O que faz: extrai para assets\sketchfab\models\<slug>\ (scene.gltf/.bin/textures) ou
# <slug>.glb, atualiza assets\sketchfab\CREDITS.json e imprime as linhas GLB_VEHICLES
# prontas para colar em js\models.js (rotY precisa de ajuste visual por modelo).
param([string]$Token = $env:SKETCHFAB_API_TOKEN, [string]$SoChave = "", [string]$Lista = "sketchfab-lista.json")

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$lista = Get-Content (Join-Path $root $Lista) -Raw | ConvertFrom-Json
$destBase = Join-Path $root 'assets\sketchfab\models'
$manualDir = Join-Path $root 'sketchfab-downloads'
$creditsPath = Join-Path $root 'assets\sketchfab\CREDITS.json'
$credits = @(Get-Content $creditsPath -Raw | ConvertFrom-Json)

function Install-Zip([string]$zip, [object]$m) {
  $stage = Join-Path $env:TEMP ("sf-" + $m.slug + "-" + [guid]::NewGuid().ToString('N').Substring(0,8))
  New-Item -ItemType Directory -Force $stage | Out-Null
  Expand-Archive -Path $zip -DestinationPath $stage -Force
  $gltf = Get-ChildItem -Recurse $stage -Filter 'scene.gltf' | Select-Object -First 1
  if (-not $gltf) { throw "scene.gltf nao encontrado dentro de $zip (baixe o formato glTF, nao Source)" }
  $target = Join-Path $destBase $m.slug
  if (Test-Path $target) { Remove-Item -Recurse -Force $target }
  Copy-Item -Recurse -Force $gltf.Directory.FullName $target
  Remove-Item -Recurse -Force $stage
  return "assets/sketchfab/models/$($m.slug)/scene.gltf"
}

foreach ($m in $lista.modelos) {
  if ($SoChave -and $m.chave -ne $SoChave) { continue }
  if (-not $m.uid) { Write-Host "PULAR $($m.chave): sem uid (slot sem modelo)"; continue }
  $url = $null
  $zipManual = Join-Path $manualDir ($m.slug + '.zip')
  $glbManual = Join-Path $manualDir ($m.slug + '.glb')
  if (Test-Path $glbManual) {
    Copy-Item -Force $glbManual (Join-Path $destBase ($m.slug + '.glb'))
    $url = "assets/sketchfab/models/$($m.slug).glb"
  } elseif (Test-Path $zipManual) {
    $url = Install-Zip $zipManual $m
  } elseif ($Token) {
    $headers = @{ Authorization = "Token $Token" }
    $dl = Invoke-RestMethod -Headers $headers -Uri "https://api.sketchfab.com/v3/models/$($m.uid)/download"
    $tmpZip = Join-Path $env:TEMP ($m.slug + '.zip')
    Invoke-WebRequest -Uri $dl.gltf.url -OutFile $tmpZip
    $url = Install-Zip $tmpZip $m
    Remove-Item -Force $tmpZip -ErrorAction SilentlyContinue
  } else {
    Write-Host "PULAR $($m.chave): sem arquivo em sketchfab-downloads\ e sem SKETCHFAB_API_TOKEN ($($m.viewerUrl))"
    continue
  }
  Write-Host "OK   $($m.chave) -> $url"

  # creditos (mescla por uid, padrao do CREDITS.json existente)
  if (-not ($credits | Where-Object { $_.uid -eq $m.uid })) {
    $credits += [ordered]@{
      uid = $m.uid; name = $m.name; author = $m.author; license = $m.license
      viewerUrl = $m.viewerUrl; category = $m.chave; file = "$($m.slug).glb"; bytes = 0; glbMB = 0
    }
  }
  Write-Host "     GLB_VEHICLES: $($m.chave): {url:'$url', rotY:0},"
}

$credits | ConvertTo-Json -Depth 5 | Set-Content -Encoding UTF8 $creditsPath
Write-Host "`nCREDITS.json atualizado. Cole as linhas acima em js\models.js (GLB_VEHICLES), ajuste rotY/len vendo no jogo e rode os testes."
