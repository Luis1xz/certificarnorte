$ErrorActionPreference = 'Stop'
$api = 'https://yqogrmrpmqjfnymdhtdo.supabase.co/rest/v1'
$userAgent = 'certificarnorte-server-setup/1.0'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Read-Secret([string]$Prompt) {
  $secure = Read-Host -Prompt $Prompt -AsSecureString
  return [System.Net.NetworkCredential]::new('', $secure).Password
}

try {
  $key = Read-Secret 'Clave secreta de Supabase'
  if ([string]::IsNullOrWhiteSpace($key)) { throw 'No se recibió ninguna clave. Pégala en la terminal y pulsa Enter.' }
  if (-not ($key.StartsWith('sb_secret_') -or $key.StartsWith('eyJ'))) {
    throw 'La clave ingresada no tiene el formato de una clave secreta de Supabase.'
  }
  $headers = @{ apikey = $key }
  if ($key.StartsWith('eyJ')) { $headers.Authorization = "Bearer $key" }
  Write-Host 'Verificando clave...'
  Invoke-RestMethod -Uri "$api/cn_staff_accounts?select=username&limit=1" -Headers $headers -UserAgent $userAgent | Out-Null
  Write-Host 'Clave aceptada. Escribe las tres contraseñas nuevas; no se mostrarán.'
  $admin = Read-Secret 'Nueva contraseña admin'
  $indumil = Read-Secret 'Nueva contraseña indumil'
  $sanidad = Read-Secret 'Nueva contraseña sanidad'
  if (@($admin, $indumil, $sanidad) | Where-Object { $_.Length -lt 12 -or $_.Length -gt 128 }) {
    throw 'Cada contraseña debe tener entre 12 y 128 caracteres.'
  }
  $body = @{ p_admin = $admin; p_indumil = $indumil; p_sanidad = $sanidad } | ConvertTo-Json -Compress
  Invoke-RestMethod -Uri "$api/rpc/cn_recover_staff" -Method Post -Headers $headers -UserAgent $userAgent -ContentType 'application/json' -Body $body | Out-Null
  Write-Host 'Contraseñas actualizadas y cuentas desbloqueadas.'
} catch {
  $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 'sin respuesta HTTP' }
  $reason = if ($_.Exception -is [System.Management.Automation.RuntimeException]) { $_.Exception.Message } else { "Estado: $status. Tipo: $($_.Exception.GetType().Name)." }
  Write-Host "No se completó la recuperación. $reason" -ForegroundColor Red
  exit 1
} finally {
  Remove-Variable key, admin, indumil, sanidad, body -ErrorAction SilentlyContinue
}
