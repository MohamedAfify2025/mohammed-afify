$ErrorActionPreference = "Stop"

$RepoUrl = "https://github.com/MohamedAfify2025/mohammed-afify.git"
$WorkRoot = Join-Path $env:TEMP "MohammedAfify-GuestShowcase-Deploy"
$RepoPath = Join-Path $WorkRoot "mohammed-afify"
$TargetRelative = "assets/images/guest-course-showcase.png"
$DefaultImage = Join-Path $env:USERPROFILE "Downloads\guest-course-showcase.png"

Write-Host "=== Deploy approved guest showcase image ===" -ForegroundColor Cyan
Write-Host "Save the generated image from this chat as: $DefaultImage" -ForegroundColor Yellow

$ImagePath = Read-Host "Image full path (press Enter to use the Downloads path above)"
if ([string]::IsNullOrWhiteSpace($ImagePath)) { $ImagePath = $DefaultImage }
$ImagePath = $ImagePath.Trim().Trim('"')

if (-not (Test-Path -LiteralPath $ImagePath -PathType Leaf)) {
    throw "Image file not found: $ImagePath"
}
if ([IO.Path]::GetExtension($ImagePath).ToLowerInvariant() -ne ".png") {
    throw "Please save the image as PNG with the filename guest-course-showcase.png"
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw "Git is not installed or is not available in PATH."
}

New-Item -ItemType Directory -Path $WorkRoot -Force | Out-Null
if (Test-Path -LiteralPath $RepoPath) {
    Remove-Item -LiteralPath $RepoPath -Recurse -Force
}

Write-Host "[1/4] Cloning the website repository..." -ForegroundColor Cyan
git clone $RepoUrl $RepoPath
if ($LASTEXITCODE -ne 0) { throw "Git clone failed." }

Set-Location $RepoPath
git checkout main
if ($LASTEXITCODE -ne 0) { throw "Could not checkout main." }

$TargetPath = Join-Path $RepoPath $TargetRelative
$TargetDirectory = Split-Path -Parent $TargetPath
New-Item -ItemType Directory -Path $TargetDirectory -Force | Out-Null

Write-Host "[2/4] Copying the approved image..." -ForegroundColor Cyan
Copy-Item -LiteralPath $ImagePath -Destination $TargetPath -Force

Write-Host "[3/4] Checking the image and staging only this file..." -ForegroundColor Cyan
Add-Type -AssemblyName System.Drawing
$Image = [System.Drawing.Image]::FromFile($TargetPath)
try {
    Write-Host ("Image dimensions: {0} x {1}" -f $Image.Width, $Image.Height)
    if ($Image.Width -lt 1000 -or $Image.Height -lt 300) {
        throw "The image dimensions are unexpectedly small. Deployment stopped."
    }
} finally {
    $Image.Dispose()
}

git add -- $TargetRelative
if ($LASTEXITCODE -ne 0) { throw "Git add failed." }

git diff --cached --quiet
if ($LASTEXITCODE -eq 0) {
    Write-Host "The image is already identical to the version in GitHub. Nothing to push." -ForegroundColor Yellow
    exit 0
}

git commit -m "Add approved guest course showcase image"
if ($LASTEXITCODE -ne 0) { throw "Git commit failed." }

Write-Host "[4/4] Pushing the image to GitHub Pages..." -ForegroundColor Cyan
git push origin main
if ($LASTEXITCODE -ne 0) { throw "Git push failed. Check GitHub authentication and try again." }

Write-Host "Upload completed successfully." -ForegroundColor Green
Write-Host "Image URL: https://mohamedafify2025.github.io/mohammed-afify/assets/images/guest-course-showcase.png"
Write-Host "Website:   https://mohamedafify2025.github.io/mohammed-afify/"
Write-Host "Wait for GitHub Pages, then refresh the website using Ctrl+F5." -ForegroundColor Green
