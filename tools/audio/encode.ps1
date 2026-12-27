# WAV -> 44.1 kHz MP3，用 Windows 自带的媒体转码器
param([string[]]$Only=@('first','rest','buzz'),[string]$Dst="$PSScriptRoot\..\..\game\assets")
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
[void][Windows.Media.Transcoding.MediaTranscoder,Windows.Media.Transcoding,ContentType=WindowsRuntime]
[void][Windows.Media.MediaProperties.MediaEncodingProfile,Windows.Media.MediaProperties,ContentType=WindowsRuntime]
$m=[System.WindowsRuntimeSystemExtensions].GetMethods()
$op=($m|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0]
$pr=($m|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1'})[0]
function Wait-Op($o,$t){$k=$op.MakeGenericMethod($t).Invoke($null,@($o));$k.Wait();$k.Result}
$src=(Resolve-Path "$PSScriptRoot\wav").Path; $dst=(Resolve-Path $Dst).Path
$dir=Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($dst)) ([Windows.Storage.StorageFolder])
foreach($j in @(@('first',1,160000),@('rest',1,128000),@('buzz',2,160000))){
  if($Only -notcontains $j[0]){continue}
  $in=Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync("$src\$($j[0]).wav")) ([Windows.Storage.StorageFile])
  $out=Wait-Op ($dir.CreateFileAsync("$($j[0]).mp3",[Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $p=[Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::High)
  $p.Audio=[Windows.Media.MediaProperties.AudioEncodingProperties]::CreateMp3(44100,$j[1],$j[2])
  $r=Wait-Op ((New-Object Windows.Media.Transcoding.MediaTranscoder).PrepareFileTranscodeAsync($in,$out,$p)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if(-not $r.CanTranscode){throw "cannot transcode $($j[0]): $($r.FailureReason)"}
  $k=$pr.MakeGenericMethod([double]).Invoke($null,@($r.TranscodeAsync()));$k.Wait()
  "$($j[0]).mp3 $([int]((Get-Item "$dst\$($j[0]).mp3").Length/1KB)) KB"
}
