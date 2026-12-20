param(
  [Parameter(Mandatory = $true)]
  [string]$StackName
)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

$outputsJson = aws cloudformation describe-stacks `
  --stack-name $StackName `
  --query 'Stacks[0].Outputs' `
  --output json
if ($LASTEXITCODE -ne 0) {
  throw 'Could not read the deployed CloudFormation stack outputs.'
}
$outputs = $outputsJson | ConvertFrom-Json
$mapping = @{
  USERS_TABLE = 'UsersTableName'
  EMAILS_TABLE = 'EmailsTableName'
  NGOS_TABLE = 'NgosTableName'
  SHELTERS_TABLE = 'SheltersTableName'
  INVENTORY_TABLE = 'InventoryTableName'
  DONATIONS_TABLE = 'DonationsTableName'
  REQUESTS_TABLE = 'RequestsTableName'
  BUNDLES_TABLE = 'BundlesTableName'
}

foreach ($environmentName in $mapping.Keys) {
  $output = $outputs | Where-Object { $_.OutputKey -eq $mapping[$environmentName] }
  if (-not $output) {
    throw "CloudFormation output $($mapping[$environmentName]) is missing."
  }
  [Environment]::SetEnvironmentVariable($environmentName, $output.OutputValue, 'Process')
}

node .\scripts\seed.mjs
if ($LASTEXITCODE -ne 0) {
  throw 'Demo data seeding failed.'
}
