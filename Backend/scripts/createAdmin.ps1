$defaultEmail = 'partya1009@gmail.com'
$adminName = Read-Host 'Admin display name (press Enter to use the login email)'
if ([string]::IsNullOrWhiteSpace($adminName)) {
  $adminName = $defaultEmail
}

$adminEmail = Read-Host "Admin login email [$defaultEmail]"
if ([string]::IsNullOrWhiteSpace($adminEmail)) {
  $adminEmail = $defaultEmail
}

$securePassword = Read-Host 'Create a new admin password (minimum 12 characters; input is hidden)' -AsSecureString
$plainPassword = [System.Net.NetworkCredential]::new('', $securePassword).Password

try {
  $env:ADMIN_NAME = $adminName
  $env:ADMIN_EMAIL = $adminEmail
  $env:ADMIN_PASSWORD = $plainPassword
  $scriptPath = Join-Path $PSScriptRoot 'createAdmin.js'
  & node $scriptPath
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
} finally {
  Remove-Item Env:ADMIN_NAME -ErrorAction SilentlyContinue
  Remove-Item Env:ADMIN_EMAIL -ErrorAction SilentlyContinue
  Remove-Item Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Remove-Variable securePassword, plainPassword -ErrorAction SilentlyContinue
}
