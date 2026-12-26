# Installs 3.22.0, the last version spelled "OpenFryday", leaves a chat in it, then installs the freshly built package over it: only the new one must remain, with the same chat. Used by the build on GitHub.
$ErrorActionPreference = 'Stop'
$vecchio = Join-Path $env:RUNNER_TEMP 'prima.exe'; $porta = 17990; $env:OPENFRYDAY_PORTA = "$porta"; $env:OPENFRIDAY_PORTA = "$porta"
try { Invoke-WebRequest 'https://github.com/sp4c3dr4g0n2/OpenFriday/releases/download/v3.22.0/OpenFryday-Setup-3.22.0.exe' -OutFile $vecchio -UseBasicParsing } catch { Write-Host "::warning::The previous version is not available any more: update not tested. $_"; exit 0 }
function Attendi { foreach ($i in 1..60) { Start-Sleep 1; try { if ((Invoke-WebRequest "http://127.0.0.1:$porta/" -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200) { Start-Sleep 3; return } } catch {} }; throw 'The engine does not answer' }
function Entra($dati, $testa) { $script:h = @{ $testa = '1' }; $t = (Get-Content "$dati\gettone-locale" -Raw).Trim(); Invoke-WebRequest "http://127.0.0.1:$porta/api/entra" -Method Post -Headers $h -ContentType 'application/json' -Body (@{ gettone = $t } | ConvertTo-Json) -SessionVariable s -UseBasicParsing | Out-Null; $script:s = $s }
function Chiama($nome, $dati) { $r = Invoke-RestMethod "http://127.0.0.1:$porta/api/$nome" -Method Post -Headers $h -ContentType 'application/json' -Body ($dati | ConvertTo-Json -Depth 5) -WebSession $s; if (-not $r.ok) { throw "$nome`: $($r.errore)" }; $r.dati }
$run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'; $prima = "$env:APPDATA\OpenFryday"; $dopo = "$env:APPDATA\OpenFriday"
Start-Process $vecchio -ArgumentList '/S' -Wait; $ve = Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter OpenFryday.exe | Select-Object -First 1; if (-not $ve) { throw 'The previous version was not installed' }
Start-Process $ve.FullName; Attendi; Entra "$prima\dati" 'x-fryday'; $c = Chiama 'nuova' @{ agente = 'fryday' }; Chiama 'titola' @{ id = $c.id; titolo = 'Kept across the update' } | Out-Null; Write-Host "Previous version ready, chat $($c.id)"
New-Item $run -Force | Out-Null; Set-ItemProperty $run 'org.openfryday.app' "`"$($ve.FullName)`" --nascosta"
# The old one is still open on purpose: that is how people update.
Start-Process (Get-ChildItem release\OpenFriday-Setup-*.exe | Select-Object -First 1).FullName -ArgumentList '/S' -Wait; Start-Sleep 2
if (Test-Path $ve.FullName) { throw 'The previous version is still installed' }; if (Get-Process OpenFryday -ErrorAction SilentlyContinue) { throw 'The previous version is still open' }
$voci = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' | Where-Object DisplayName -Match 'OpenFr[iy]day' | ForEach-Object DisplayName; Write-Host "Installed programs: $($voci -join ', ')"; if (@($voci).Count -ne 1 -or $voci -match 'Fryday') { throw 'The list of installed programs is wrong' }
$nu = Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter OpenFriday.exe | Select-Object -First 1; Start-Process $nu.FullName; Attendi
if (Test-Path "$prima\dati") { throw 'The data are still under the old name' }; Entra "$dopo\dati" 'x-friday'; $a = (Chiama 'avvio' @{}).config.agente; $t = @(Chiama 'conversazioni' @{ agente = 'friday' } | Where-Object id -EQ $c.id)[0]
Write-Host "Agent: $a; chat: $($t.titolo) ($($t.agente))"; if ($a -ne 'friday' -or $t.titolo -ne 'Kept across the update' -or $t.agente -ne 'friday') { throw 'Settings or chats were lost' }
$r = Get-ItemProperty $run; if ($r.'org.openfryday.app') { throw 'It would still try to start the old program' }; if (-not ($r.PSObject.Properties | Where-Object { $_.Value -match 'OpenFriday\.exe' })) { throw 'Start with Windows was lost' }; Write-Host 'Start with Windows: kept'
Get-Process OpenFriday, Mano -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 2; Remove-Item $dopo -Recurse -Force; Write-Host 'Update: OK'
