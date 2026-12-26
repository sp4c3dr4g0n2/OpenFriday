# Installs the freshly built package, opens the program, checks that the engine answers, takes a picture, closes it and removes it. Used by the build on GitHub.
$ErrorActionPreference = 'Stop'
$setup = (Get-ChildItem release\OpenFryday-Setup-*.exe | Select-Object -First 1).FullName; New-Item -ItemType Directory -Force release\prova | Out-Null; $fuori = (Resolve-Path release\prova).Path
Write-Host "Installer: $setup ($([math]::Round((Get-Item $setup).Length / 1MB)) MB)"
Start-Process $setup -ArgumentList '/S' -Wait
$exe = Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter OpenFryday.exe -ErrorAction SilentlyContinue | Select-Object -First 1; if (-not $exe) { throw 'The program was not installed' }; Write-Host "Installed in $($exe.DirectoryName)"
foreach ($f in 'Mano.exe', 'Mano.cs') { if (-not (Test-Path (Join-Path $exe.DirectoryName "resources\app.asar.unpacked\server\windows\$f"))) { throw "Missing $f" } }
Get-Process OpenFryday -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2
$env:OPENFRYDAY_HOME = Join-Path $env:RUNNER_TEMP 'fryday-casa'; $env:OPENFRYDAY_PORTA = '17991'; $env:OPENFRYDAY_SCORCIATOIE = '1'; $p = Start-Process $exe.FullName -PassThru -RedirectStandardError "$fuori\errori.txt" -RedirectStandardOutput "$fuori\uscita.txt"
$ok = $false; foreach ($i in 1..60) { Start-Sleep 1; try { $r = Invoke-WebRequest 'http://127.0.0.1:17991/' -UseBasicParsing -TimeoutSec 3; if ($r.StatusCode -eq 200) { $ok = $true; break } } catch {} }
if (-not $ok) { Get-Content "$fuori\*.txt"; throw 'The engine does not answer' }; Write-Host "Engine ready after $i s"; Start-Sleep 12
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
function Foto($nome) { $b = [Windows.Forms.SystemInformation]::VirtualScreen; $img = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($img); $g.CopyFromScreen($b.Location, [Drawing.Point]::Empty, $b.Size); $img.Save("$fuori\$nome.png"); $k = 0; $n = 0; for ($x = 0; $x -lt $b.Width; $x += 16) { for ($y = 0; $y -lt $b.Height; $y += 16) { $k += $img.GetPixel($x, $y).GetBrightness(); $n++ } }; $script:luce = [math]::Round($k / $n, 2); Write-Host "Picture ${nome}: brightness $luce" }
Foto finestra
$h = @{ 'x-fryday' = '1' }; $t = (Get-Content "$env:OPENFRYDAY_HOME\gettone-locale" -Raw).Trim(); Invoke-WebRequest 'http://127.0.0.1:17991/api/entra' -Method Post -Headers $h -ContentType 'application/json' -Body (@{ gettone = $t } | ConvertTo-Json) -SessionVariable s -UseBasicParsing | Out-Null
$r = (Invoke-WebRequest 'http://127.0.0.1:17991/api/schermi' -Method Post -Headers $h -ContentType 'application/json' -Body '{}' -WebSession $s -UseBasicParsing).Content; Write-Host "Monitors: $r"; if ($r -notmatch '"ok":true') { throw 'The window control does not answer' }
function Chiama($nome, $dati) { $r = (Invoke-WebRequest "http://127.0.0.1:17991/api/$nome" -Method Post -Headers $h -ContentType 'application/json' -Body ($dati | ConvertTo-Json -Depth 5) -WebSession $s -UseBasicParsing -SkipHttpErrorCheck).Content; Write-Host "${nome}: $($r.Substring(0, [math]::Min(500, $r.Length)))"; $r }
function Finestre { (Chiama 'schermi' @{} | ConvertFrom-Json).dati.finestre | ForEach-Object { "$($_.app) $($_.x),$($_.y) $($_.w)x$($_.h)" } | Write-Host }
Chiama 'salva_globo' @{ attivo = $true } | Out-Null; Start-Sleep 6; Foto companion
[Windows.Forms.SendKeys]::SendWait('^%f'); Start-Sleep 6; Foto popup; Finestre; [Windows.Forms.SendKeys]::SendWait('{ESC}'); Start-Sleep 2
$sc = (Chiama 'scorciatoie' @{} | ConvertFrom-Json).dati.voci; Write-Host "Shortcuts: $(($sc | Where-Object ok).tasti -join ', ')"; if (-not ($sc | Where-Object ok)) { throw 'No shortcut registered' }
$r = Chiama 'apri_plancia' @{ fai = 'apri' }; Start-Sleep 7; Foto plancia; if ($luce -gt 0.3) { throw 'The deck is drawn too bright' }; if ($r -notmatch '"ok":true') { throw 'The deck did not open' }; Chiama 'apri_plancia' @{ fai = 'chiudi' } | Out-Null; Start-Sleep 2
$w = Get-Process OpenFryday | Where-Object MainWindowTitle; Write-Host "Windows: $($w.MainWindowTitle -join ', ')"; if (-not $w) { throw 'No window' }
Get-Process OpenFryday | Select-Object Id, @{ n = 'MB'; e = { [math]::Round($_.WorkingSet64 / 1MB) } } | Format-Table | Out-String | Write-Host
Stop-Process -Id $p.Id -Force; foreach ($i in 1..15) { Start-Sleep 1; if (-not (Get-Process OpenFryday, Mano -ErrorAction SilentlyContinue)) { break } }; $resta = Get-Process OpenFryday, Mano -ErrorAction SilentlyContinue; if ($resta) { $resta | Format-Table | Out-String | Write-Host; throw 'Something stays open after the window dies' }; Write-Host "Everything closed after $i s"
Get-Content "$fuori\errori.txt" -ErrorAction SilentlyContinue | Select-Object -First 40
$un = Get-ChildItem $exe.DirectoryName -Filter 'Uninstall*.exe' | Select-Object -First 1; Start-Process $un.FullName -ArgumentList '/S' -Wait; foreach ($i in 1..20) { Start-Sleep 1; if (-not (Test-Path $exe.FullName)) { break } }; if (Test-Path $exe.FullName) { throw 'Uninstall left the program behind' }; Write-Host 'Removed'
