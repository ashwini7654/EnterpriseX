param(
  [string]$BackupDir = ".\backups"
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$Timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$TargetFile = Join-Path $BackupDir "enterprisex_$Timestamp.sql"
$ChecksumFile = "$TargetFile.sha256"

if ($env:DATABASE_URL) {
  & pg_dump $env:DATABASE_URL --no-owner --no-privileges -f $TargetFile
} else {
  if (-not $env:PGHOST -or -not $env:PGUSER -or -not $env:PGDATABASE) {
    throw "Set DATABASE_URL or PGHOST, PGUSER, and PGDATABASE environment variables."
  }
  & pg_dump -h $env:PGHOST -U $env:PGUSER -d $env:PGDATABASE --no-owner --no-privileges -f $TargetFile
}

if ($LASTEXITCODE -ne 0) {
  throw "pg_dump failed with exit code $LASTEXITCODE"
}

$Hash = (Get-FileHash -Path $TargetFile -Algorithm SHA256).Hash.ToLowerInvariant()
"$Hash  $(Split-Path $TargetFile -Leaf)" | Out-File -FilePath $ChecksumFile -Encoding ascii

Write-Host "Backup created: $TargetFile"
Write-Host "Checksum written: $ChecksumFile"
