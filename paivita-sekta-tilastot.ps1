# Päivitä SekTan staattinen sarjataulukko, pistepörssi ja otteluohjelma molempiin projekteihin
# Käyttö:
#   .\paivita-sekta-tilastot.ps1           -> Päivittää tiedostot paikallisesti
#   .\paivita-sekta-tilastot.ps1 -Deploy   -> Päivittää ja julkaisee kokoonpano.web.app + GitHub Pages
param(
    [switch]$Deploy
)

$ErrorActionPreference = "Stop"
$kentallisetDir = $PSScriptRoot
$webPagesDir = Join-Path (Split-Path $kentallisetDir -Parent) "SekTa_WebPages"

Write-Host "1/2 Päivitetään Kentälliset (sekta-sarja.html)..." -ForegroundColor Cyan
Push-Location $kentallisetDir
node scripts/update-sekta-stats.mjs --out-dir . --back-href "./" --back-label "← Takaisin Kentällisiin" --alt-href "https://chandalar.github.io/SekTa_WebPages/" --alt-label "SekTan kotisivut"
Pop-Location

if (Test-Path $webPagesDir) {
    Write-Host "2/2 Päivitetään SekTa_WebPages (public/sekta-sarja.html + leagueStandings.js)..." -ForegroundColor Cyan
    Push-Location $webPagesDir
    node scripts/update-sekta-stats.mjs --out-dir public --league-js src/data/leagueStandings.js --back-href "./" --back-label "← Takaisin kotisivuille" --alt-href "https://kokoonpano.web.app/" --alt-label "Kentälliset-sovellus"
    Pop-Location
}

if ($Deploy) {
    Write-Host "Julkaistaan Kentälliset (GitHub + kokoonpano.web.app)..." -ForegroundColor Yellow
    Push-Location $kentallisetDir
    git add sekta-sarja.html sekta-sarja.json
    $hasChanges = git diff --cached --name-only
    if ($hasChanges) {
        git commit -m "chore: päivitä SekTan sarjataulukko ja pistepörssi"
        git push origin main
    }
    npx --yes firebase-tools deploy --only hosting
    Pop-Location
    Write-Host "Valmis! Päivitetty osoitteessa https://kokoonpano.web.app/sekta-sarja.html" -ForegroundColor Green
} else {
    Write-Host "Päivitetty paikallisesti! Aja '.\paivita-sekta-tilastot.ps1 -Deploy' julkaistaksesi heti pilveen." -ForegroundColor Green
}
