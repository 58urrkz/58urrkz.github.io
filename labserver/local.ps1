param([switch]$Verify)
$ErrorActionPreference='Stop'
$original = Get-Location
Set-Location -LiteralPath $PSScriptRoot
if(!(Test-Path -LiteralPath './yk-lab.exe')){go build -o yk-lab.exe .; if ($LASTEXITCODE){throw 'Go build failed'}}
$base = Join-Path $env:TEMP ("yk-test-"+[guid]::NewGuid().ToString("N"))
New-Item -Path $base -ItemType Directory | Out-Null
$mysql="E:/xuexi1/MySQL/bin/mysqld.exe"
$redis="C:/Program Files/Redis/redis-server.exe"
$env:LAB_REDIS_PASSWORD=[guid]::NewGuid().ToString("N")
$pw=[guid]::NewGuid().ToString("N")
$env:LAB_REDIS="127.0.0.1:36593"
$env:LAB_DSN="yk:$pw@tcp(127.0.0.1:36592)/yk_lab?timeout=2s&readTimeout=5s&writeTimeout=5s"
$env:LAB_ADDR="127.0.0.1:36594"
$env:LAB_WEB=(Resolve-Path ../dist).Path
foreach ($port in 36592,36593,36594) {
  $listener=[System.Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$port)
  $listener.Start()
  $listener.Stop()
}
Set-Content -LiteralPath "$base/init.sql" -Encoding ascii -Value @(
"ALTER USER 'root'@'localhost' IDENTIFIED BY '$([guid]::NewGuid().ToString('N'))';",
"CREATE DATABASE yk_lab;",
"CREATE USER 'yk'@'127.0.0.1' IDENTIFIED BY '$pw';",
"GRANT ALL ON yk_lab.* TO 'yk'@'127.0.0.1';")
Set-Content -LiteralPath "$base/lab.conf" -Encoding ascii -Value @("bind 127.0.0.1","port 36593","requirepass $env:LAB_REDIS_PASSWORD",'save ""','appendonly no')
$flags=@("--no-defaults", "--datadir=`"$base/data`"", "--basedir=E:/xuexi1/MySQL","--mysqlx=OFF","--console","--innodb-buffer-pool-size=32M")
function Start-LabJob($exe,$params,$key) {
  Start-Process -FilePath $exe -ArgumentList $params -PassThru -WorkingDirectory $base -WindowStyle Hidden -RedirectStandardError "$base/$key.err" -RedirectStandardOutput "$base/$key.out"
}
function Wait-LabPort($port,$proc,$key) {
  for($i=0;$i -lt 80;$i++){
    if($proc.HasExited){Get-Content "$base/$key.err","$base/$key.out" -Tail 7;throw "Startup error $key"}
    $socket=[Net.Sockets.TcpClient]::new()
    try {$socket.Connect('127.0.0.1',$port);return} catch{Start-Sleep -Milliseconds 250} finally{$socket.Dispose()}
  }
  throw "timeout $key"
}
try{
 $init=Start-LabJob $mysql ($flags+@("--initialize-insecure")) 'init'
 $init.WaitForExit()
 if($init.ExitCode){Get-Content "$base/init.err" -Tail 8;throw "init failed"}
 $db=Start-LabJob $mysql ($flags+@("--no-monitor","--bind-address=127.0.0.1","--port=36592","--init-file=`"$base/init.sql`"")) 'mysql'
 Wait-LabPort 36592 $db 'mysql'
 $cache=Start-LabJob $redis @("lab.conf") 'redis'
 Wait-LabPort 36593 $cache 'redis'
 $api=Start-LabJob (Resolve-Path ./yk-lab.exe).Path @("serve") 'api'
 Wait-LabPort 36594 $api 'api'
 if ($Verify) {
   node record.cjs
   if ($LASTEXITCODE){throw 'verification failed'}
 } else {
   Write-Host 'http://127.0.0.1:36594/lab.html#trace'
   Read-Host 'Press Enter to stop the temporary lab'
 }
} finally {
 Set-Location -LiteralPath $original
 foreach($p in @($api,$db,$cache)){if($null -ne $p -and !$p.HasExited){$p.Kill($true);$p.WaitForExit()}}
 Start-Sleep -Milliseconds 600
 $full=(Resolve-Path -LiteralPath $base).Path
 if((Split-Path -Parent $full) -eq (Resolve-Path -LiteralPath $env:TEMP).Path -and (Split-Path -Leaf $full) -match '^yk-test-[a-f0-9]{32}$'){Remove-Item -LiteralPath $full -Recurse -Force}
}
