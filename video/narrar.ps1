# Gera a narração de cada cena com a voz pt-BR do Windows (Microsoft Maria).
#   powershell -File video/narrar.ps1 <falas.json> <pasta_saida>
param([string]$Falas, [string]$Saida)
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice('Microsoft Maria Desktop')
$s.Rate = 1
$cenas = Get-Content -Raw -Encoding UTF8 $Falas | ConvertFrom-Json
foreach ($c in $cenas) {
  $s.SetOutputToWaveFile((Join-Path $Saida ($c.id + '.wav')))
  $s.Speak($c.fala)
}
$s.SetOutputToNull()
