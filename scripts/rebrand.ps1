# MoVero Rebrand Script — replace all "Vero Admin" with "MoVero Admin" in controllers
$controllersPath = "d:\final-final\controllers"
Get-ChildItem -Path $controllersPath -Filter "*.js" | ForEach-Object {
    $content = Get-Content $_.FullName -Raw
    $updated = $content -replace "Vero Admin", "MoVero Admin"
    $updated = $updated -replace "Vero الرئيسية", "MoVero الرئيسية"
    $updated = $updated -replace "لوحة تحكم Vero", "لوحة تحكم MoVero"
    Set-Content $_.FullName $updated -NoNewline
    Write-Host "Updated controller: $($_.Name)"
}

# Update login view
$loginPath = "d:\final-final\views\auth\login.ejs"
$loginContent = Get-Content $loginPath -Raw
$loginUpdated = $loginContent -replace "Vero Admin", "MoVero Admin"
$loginUpdated = $loginUpdated -replace ">Vero<", ">MoVero<"
Set-Content $loginPath $loginUpdated -NoNewline
Write-Host "Updated: login.ejs"

Write-Host "All brand text replacements completed!"
