$controllers = @(
    'd:\final-final\controllers\adminAuthController.js',
    'd:\final-final\controllers\adminManagementController.js',
    'd:\final-final\controllers\analyticsController.js',
    'd:\final-final\controllers\dashboardController.js',
    'd:\final-final\controllers\feedbackController.js',
    'd:\final-final\controllers\inventoryController.js',
    'd:\final-final\controllers\inventoryItemController.js',
    'd:\final-final\controllers\ordersController.js',
    'd:\final-final\controllers\productController.js',
    'd:\final-final\controllers\promoController.js',
    'd:\final-final\controllers\userAccountsController.js'
)

$enc = [System.Text.Encoding]::UTF8

foreach ($path in $controllers) {
    $content = [System.IO.File]::ReadAllText($path, $enc)
    $updated = $content.Replace('Vero Admin', 'MoVero Admin')
    [System.IO.File]::WriteAllText($path, $updated, $enc)
    Write-Host "Updated: $(Split-Path $path -Leaf)"
}

# dashboardController description line
$dcPath = 'd:\final-final\controllers\dashboardController.js'
$dcContent = [System.IO.File]::ReadAllText($dcPath, $enc)
$dcUpdated = $dcContent.Replace('Vero ', 'MoVero ')
[System.IO.File]::WriteAllText($dcPath, $dcUpdated, $enc)
Write-Host "Updated description in dashboardController.js"

# login.ejs
$loginPath = 'd:\final-final\views\auth\login.ejs'
$loginContent = [System.IO.File]::ReadAllText($loginPath, $enc)
$loginUpdated = $loginContent.Replace('Vero Admin', 'MoVero Admin').Replace('>Vero<', '>MoVero<')
[System.IO.File]::WriteAllText($loginPath, $loginUpdated, $enc)
Write-Host "Updated: login.ejs"

Write-Host "All brand replacements done!"
