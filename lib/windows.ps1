param([ValidateSet('Enable','Disable','Probe')][string]$Action)
$ErrorActionPreference = 'Stop'
if ($Action -eq 'Probe') {
    $clients = @(Get-Process -Name Weixin,WeChat -ErrorAction SilentlyContinue)
    if (!$clients.Count) { 'offline'; exit }
    # Only query app-level accessibility markers. Missing markers never prove login.
    try {
        Add-Type -AssemblyName UIAutomationClient
        $element = [Windows.Automation.AutomationElement]
        foreach ($client in $clients) {
            if (!$client.MainWindowHandle.ToInt64()) { continue }
            $root = $element::FromHandle($client.MainWindowHandle)
            $class = $root.Current.ClassName
            if ($class -match 'LoginWnd|LoginWindow') { 'login'; exit }
            if ($class -match 'WeChatMainWnd|WeixinMainWindow') { 'ready'; exit }
            foreach ($label in @('进入微信','扫码登录','登录微信','通讯录')) {
                $condition = [Windows.Automation.PropertyCondition]::new($element::NameProperty,$label)
                $marker = $root.FindFirst([Windows.Automation.TreeScope]::Descendants, $condition)
                if ($marker -and $marker.Current.ControlType.ProgrammaticName -eq 'ControlType.Button') {
                    if ($label -eq '通讯录') { 'ready' } else { 'login' }
                    exit
                }
            }
        }
    } catch {}
    'running'
    exit
}
$folder = [Environment]::GetFolderPath('Startup')
$path = Join-Path $folder 'DSH Loopback WeChat.lnk'
$tag = 'dsh-loopback-wechat: start DeepSeek Harness'
$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($path)
if ((Test-Path -LiteralPath $path) -and $link.Description -ne $tag) { throw 'Shortcut name already taken' }
if ($Action -eq 'Disable') {
    if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path }
    exit
}
$target = Join-Path $env:LOCALAPPDATA 'Programs\DeepSeek Harness\DeepSeek Harness.exe'
if (!(Test-Path -LiteralPath $target -PathType Leaf)) { throw 'Desktop app not found' }
$link.TargetPath = $target
$link.WorkingDirectory = Split-Path -Parent $target
$link.Description = $tag
$link.Arguments = ''
$link.WindowStyle = 7
$link.Save()
if (!(Test-Path -LiteralPath $path)) { throw 'Shortcut not created' }
