# Päivitä SekTan ja FBC 10 Akatemian staattiset sarjataulukot, pistepörssit ja otteluohjelmat
# Käyttö:
#   .\paivita-sekta-tilastot.ps1           -> Päivittää tiedostot paikallisesti
#   .\paivita-sekta-tilastot.ps1 -Deploy   -> Päivittää ja julkaisee kokoonpano.web.app + GitHub Pages
param(
    [switch]$Deploy
)

$ErrorActionPreference = "Stop"
$kentallisetDir = $PSScriptRoot
$webPagesDir = Join-Path (Split-Path $kentallisetDir -Parent) "SekTa_WebPages"

Write-Host "1/3 Päivitetään Kentälliset – SekTa (sekta-sarja.html)..." -ForegroundColor Cyan
Push-Location $kentallisetDir
node scripts/update-sekta-stats.mjs --team sekta --out-dir . --back-href "./" --back-label "← Takaisin Kentällisiin" --alt-href "https://chandalar.github.io/SekTa_WebPages/" --alt-label "SekTan kotisivut" --sibling-href "fbc-10-akatemia.html" --sibling-label "FBC 10 Akatemia"
Pop-Location

Write-Host "2/3 Päivitetään Kentälliset – FBC 10 Akatemia (fbc-10-akatemia.html)..." -ForegroundColor Cyan
Push-Location $kentallisetDir
node scripts/update-sekta-stats.mjs --team fbc-10-akatemia --out-dir . --back-href "./" --back-label "← Takaisin Kentällisiin" --sibling-href "sekta-sarja.html" --sibling-label "SekTa-tilastot"
Pop-Location

if (Test-Path $webPagesDir) {
    Write-Host "3/3 Päivitetään SekTa_WebPages (public/sekta-sarja.html + leagueStandings.js)..." -ForegroundColor Cyan
    Push-Location $webPagesDir
    node scripts/update-sekta-stats.mjs --team sekta --out-dir public --league-js src/data/leagueStandings.js --back-href "./" --back-label "← Takaisin kotisivuille" --alt-href "https://kokoonpano.web.app/" --alt-label "Kentälliset-sovellus" --sibling-href "" --sibling-label ""
    Pop-Location
}

if ($Deploy) {
    Write-Host "Julkaistaan Kentälliset (GitHub + kokoonpano.web.app)..." -ForegroundColor Yellow
    Push-Location $kentallisetDir
    git add sekta-sarja.html sekta-sarja.json fbc-10-akatemia.html fbc-10-akatemia.json
    $hasChanges = git diff --cached --name-only
    if ($hasChanges) {
        git commit -m "chore: päivitä SekTan ja FBC 10 Akatemian sarjataulukot ja pistepörssit"
        git push origin main
    }
    npx --yes firebase-tools deploy --only hosting
    Pop-Location
    Write-Host "Valmis! Päivitetty osoitteissa https://kokoonpano.web.app/sekta-sarja.html ja https://kokoonpano.web.app/fbc-10-akatemia.html" -ForegroundColor Green
} else {
    Write-Host "Päivitetty paikallisesti! Aja '.\paivita-sekta-tilastot.ps1 -Deploy' julkaistaksesi heti pilveen." -ForegroundColor Green
}
