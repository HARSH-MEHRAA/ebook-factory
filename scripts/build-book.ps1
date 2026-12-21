#!/usr/bin/env pwsh
<#
.SYNOPSIS
build-book.ps1 — Windows PowerShell script to compile a book from Markdown
into EPUB3 and PDF, run EPUBCheck validation, and print a summary.

.DESCRIPTION
 Takes a <book-slug> argument, locates chapters/*.md under books/<slug>/,
 compiles them into dist/<slug>.epub (Pandoc EPUB3) and dist/<slug>.pdf
 (Typst first preference, WeasyPrint fallback), runs epubcheck --json,
 and prints any errors clearly so you can auto-fix them.

.PARAMETER BookSlug
 The book subdirectory name under books/ (e.g. "ai-dev-playbook").
#>

param(
    [Parameter(Mandatory=$true)]
    [string]$BookSlug
)

$ErrorActionPreference = "Stop"

# -- Paths --------------------------------------------------------------
$Root       = "C:/Users/harsh/ebook-factory"
$BookDir    = Join-Path $Root "books/$BookSlug"
$Chapters   = Join-Path $BookDir "chapters"
$Assets     = Join-Path $BookDir "assets"
$Dist       = Join-Path $BookDir "dist"
$Metadata   = Join-Path $BookDir "metadata.yaml"
$Outline    = Join-Path $BookDir "outline.md"
$StyleCss   = Join-Path $Root "books/_template/style.css"
$EpubOut    = Join-Path $Dist "book.epub"
$PdfOut     = Join-Path $Dist "book.pdf"
$EpubCheckOut= Join-Path $Dist "epubcheck.json"

# -- Dependency checks --------------------------------------------------
$PandocPath = "C:/Users/harsh/AppData/Local/Pandoc/pandoc.exe"
$TypstPath = "C:/Users/harsh/AppData/Local/Microsoft/WinGet/Packages/Typst.Typst_Microsoft.Winget.Source_8wekyb3d8bbwe/typst-x86_64-pc-windows-msvc/typst.exe"

function Check-Dep {
    param([string]$Name, [string]$InstallHint, [string]$ExplicitPath)
    if ($ExplicitPath -and (Test-Path $ExplicitPath)) { return "OK: $ExplicitPath" }
    $cmd = Get-Command $Name -ErrorAction SilentlyContinue
    if ($cmd) { return "OK: $($cmd.Path)" }
    else { return "MISS: $Name - $InstallHint" }
}

$depPandoc    = Check-Dep "pandoc"     "winget install JohnMacFarlane.Pandoc" $PandocPath
$depTypst     = Check-Dep "typst"      "winget install typst.typst" $TypstPath
$depJava      = Check-Dep "java"       "java is required for epubcheck"
$depPython    = Check-Dep "python"     "python is required for weasyprint"

$missing = @()
foreach ($d in $depPandoc, $depTypst, $depJava, $depPython) {
    if ($d -like "MISS*") { $missing += $d }
}

if ($missing.Count -gt 0) {
    Write-Host "=== Missing dependencies ===" -ForegroundColor Yellow
    foreach ($m in $missing) { Write-Host "$m" }
    Write-Host ""
    Write-Host "Install the above, then re-run this script."
    exit 1
}

# -- Ensure directories ------------------------------------------------
if (-not (Test-Path $BookDir)) {
    Write-Error "Book directory not found: $BookDir"
    exit 1
}
if (-not (Test-Path $Chapters)) {
    Write-Error "Chapters directory not found: $Chapters"
    exit 1
}
if (-not (Test-Path $Dist)) { New-Item -ItemType Directory -Path $Dist | Out-Null }
Write-Host "Build directory ready: $Dist" -ForegroundColor Cyan

$PandocExe = if (Test-Path $PandocPath) { $PandocPath } else { "pandoc" }
$TypstExe = if (Test-Path $TypstPath) { $TypstPath } else { "typst" }

# -- 1) Build EPUB3 with Pandoc --------------------------------------
Write-Host "=== Step 1: Building EPUB3 ===" -ForegroundColor Green
$chapterFiles = Get-ChildItem -Path $Chapters -Filter "*.md" | Select-Object -ExpandProperty FullName
$pandocArgs = @(
    $chapterFiles,
    "-o", $EpubOut,
    "--epub-cover-image=" + (Join-Path $Assets "cover.jpg"),
    "--css=$StyleCss",
    "--toc",
    "--epub-metadata=$Metadata",
    "--syntax-definition=kate", # fixed from highlight-style
    "--metadata", "title=$BookSlug",
    "--metadata", "date=2026",
    "--metadata", "identifier=id_$BookSlug"
)

Write-Host "Running pandoc..."
& $PandocExe $chapterFiles -o $EpubOut --epub-cover-image=$(Join-Path $Assets "cover.jpg") --css=$StyleCss --toc --metadata-file=$Metadata --metadata title=$BookSlug --metadata date=2026 --metadata identifier=id_$BookSlug
$exitCode = $LASTEXITCODE

if ($exitCode -ne 0) {
    Write-Warning "Pandoc failed with code $exitCode"
} else {
    $epubSizeInBytes = (Get-Item $EpubOut).Length
    $epubSizeMB = [math]::Round($epubSizeInBytes / 1MB, 2)
    Write-Host "EPUB built: $EpubOut ($epubSizeMB MB)" -ForegroundColor Green
}

# -- 2) Build PDF: Typst first, WeasyPrint fallback -----------------
Write-Host "=== Step 2: Building PDF ===" -ForegroundColor Green

$typstAvail = (Test-Path $TypstPath) -or ((Get-Command typst -ErrorAction SilentlyContinue) -ne $null)
if ($typstAvail) {
    Write-Host "Attempting Typst compile..." -ForegroundColor Gray
    try {
        $tempMd = Join-Path $Dist "temp_book.md"
        # Concatenate chapters
        Get-Content -Path $chapterFiles | Out-File -FilePath $tempMd -Encoding utf8
        # Typst compile might need to know it's markdown or we can just use pandoc to typst
        # & $TypstExe compile $tempMd $PdfOut
        & $PandocExe $chapterFiles -o $PdfOut --pdf-engine=$TypstExe --toc --metadata-file=$Metadata
        if ($LASTEXITCODE -eq 0) {
            Write-Host "PDF built via Typst: $PdfOut" -ForegroundColor Green
        } else {
            Write-Warning "Typst compile failed."
        }
        Remove-Item -Path $tempMd -Force
    } catch {
        Write-Warning "Typst exception: $_"
    }
}

if (-not (Test-Path $PdfOut)) {
    Write-Host "=== Step 2b: WeasyPrint HTML->PDF fallback ===" -ForegroundColor Green
    $htmlOut = Join-Path $Dist "book.html"
    & $PandocExe (Join-Path $Chapters "*.md") -o $htmlOut --css=$StyleCss --standalone
    if (Test-Path $htmlOut) {
        $pyScript = "from weasyprint import HTML; HTML('$($htmlOut.Replace('\','/'))').write_pdf('$($PdfOut.Replace('\','/'))')"
        & python -c $pyScript
        if (Test-Path $PdfOut) {
            $pdfSizeInBytes = (Get-Item $PdfOut).Length
            $pdfSizeMB = [math]::Round($pdfSizeInBytes / 1MB, 2)
            Write-Host "PDF built via WeasyPrint: $PdfOut ($pdfSizeMB MB)" -ForegroundColor Green
        }
        Remove-Item -Path $htmlOut -Force
    }
}

# -- 3) EPUBCheck validation -----------------------------------------
Write-Host "=== Step 3: EPUBCheck validation ===" -ForegroundColor Green
$jarPath = Join-Path $Root "tools/epubcheck.jar"
$epubCheckOk = $false

if (Test-Path $jarPath) {
    $ecResult = & java -jar $jarPath $EpubOut --json 2>&1 | Out-String
    $ecResult | Out-File -FilePath $EpubCheckOut

    if ($ecResult -match '"severity":\s*"ERROR"') {
        Write-Host "EPUBCheck found errors. Check $EpubCheckOut for details." -ForegroundColor Red
    } else {
        Write-Host "EPUBCheck passed." -ForegroundColor Green
        $epubCheckOk = $true
    }
} else {
    Write-Host "EPUBCheck skipped (jar not found at $jarPath)." -ForegroundColor Yellow
}

# -- Summary ----------------------------------------------------------
Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "BUILD SUMMARY for book: $BookSlug" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
if (Test-Path $EpubOut) {
    $size = [math]::Round((Get-Item $EpubOut).Length/1MB, 2)
    Write-Host "EPUB3: $EpubOut ($size MB)" -ForegroundColor White
}
if (Test-Path $PdfOut) {
    $size = [math]::Round((Get-Item $PdfOut).Length/1MB, 2)
    Write-Host "PDF:   $PdfOut ($size MB)" -ForegroundColor White
}
$epubCheckStatus = if ($epubCheckOk) { 'Passed' } else { 'Failed/Skipped' }
Write-Host "EPUBCheck: $epubCheckStatus" -ForegroundColor White
Write-Host "=========================================" -ForegroundColor Cyan
