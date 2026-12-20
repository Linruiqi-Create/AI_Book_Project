param([switch]$TestBuild)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$refs = @('System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Web.Extensions.dll','System.Xaml.dll','WPF\System.Printing.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll','WPF\ReachFramework.dll')
$flags = foreach ($ref in $refs) { '/r:'+(Join-Path $framework $ref) }
$icon = Join-Path $PSScriptRoot 'paperverse.ico'
$html = Join-Path $root 'index.html'
$output = Join-Path $root 'Paperverse.exe'
$target = '/target:winexe'
if ($TestBuild) {
  $output = Join-Path (Split-Path -Parent $root) 'Paperverse-test.exe'
  $flags += '/define:TEST'
  $target = '/target:exe'
}
& $compiler /nologo /codepage:65001 /optimize+ /platform:x64 $target "/win32icon:$icon" "/out:$output" "/resource:$html,desk" $flags (Join-Path $PSScriptRoot 'Host.cs') (Join-Path $PSScriptRoot 'Printer.cs')
if ($LASTEXITCODE -ne 0) { throw 'Windows build failed' }
Write-Output $output

