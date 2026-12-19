param([int]$OwnerProcess)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
[xml]$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" WindowStyle="None"
 AllowsTransparency="True" Background="Transparent" ResizeMode="NoResize" Topmost="True"
 ShowInTaskbar="False" ShowActivated="False" SizeToContent="WidthAndHeight" Title="Loopback">
 <StackPanel Margin="6">
  <Border Name="Bubble" Background="#FFF9E9" BorderBrush="#E9DCBF" BorderThickness="1" CornerRadius="16"
          Width="320" Padding="17" Margin="0,0,0,8" Visibility="Collapsed">
   <StackPanel>
    <TextBlock Text="微信待办 · Loopback" FontWeight="Bold" Foreground="#754521" FontSize="15" Margin="0,0,0,8"/>
    <ScrollViewer MaxHeight="302" VerticalScrollBarVisibility="Auto">
      <StackPanel Name="Tasks"/>
    </ScrollViewer>
    <Button Name="Dismiss" Background="#955020" Foreground="White" BorderThickness="0" Cursor="Hand"
            FontSize="14" Content="知道了" Padding="10,7" Margin="0,10,0,0"/>
   </StackPanel>
  </Border>
  <Image Name="Orb" Width="64" Height="64" HorizontalAlignment="Right" Cursor="Hand" ToolTip="微信待办 · 拖动调整位置"/>
 </StackPanel>
</Window>
'@
$window = [Windows.Markup.XamlReader]::Load([Xml.XmlNodeReader]::new($xaml))
$orb = $window.FindName('Orb')
$bubble = $window.FindName('Bubble')
$tasks = $window.FindName('Tasks')
$orb.Source = [Windows.Media.Imaging.BitmapImage]::new([Uri]::new((Resolve-Path -LiteralPath "$PSScriptRoot\..\assets\loop.png").Path))
$area = [Windows.SystemParameters]::WorkArea
$script:right = $area.Right - 24
$script:bottom = $area.Bottom - 90
$script:acks = @{}
function Set-BallPosition {
    $screen = [Windows.SystemParameters]::WorkArea
    $window.Left = [Math]::Max($screen.Left, [Math]::Min($script:right, $screen.Right) - $window.ActualWidth)
    $window.Top = [Math]::Max($screen.Top, [Math]::Min($script:bottom, $screen.Bottom) - $window.ActualHeight)
}
$window.Add_SizeChanged({Set-BallPosition})
$orb.Add_MouseLeftButtonDown({
    $window.DragMove()
    $script:right = $window.Left + $window.ActualWidth
    $script:bottom = $window.Top + $window.ActualHeight
    Set-BallPosition
})
$window.FindName('Dismiss').Add_Click({
    [Console]::WriteLine('ACK ' + (ConvertTo-Json -InputObject $script:acks -Compress))
    [Console]::Out.Flush()
})
function Show-Reminders($frame) {
    $orb.Width = $orb.Height = [double]$frame.size
    $tasks.Children.Clear()
    $script:acks = @{}
    foreach ($task in $frame.items) {
        $script:acks[$task.id] = $task.level
        $title = [Windows.Controls.TextBlock]::new()
        $title.Text = [string]$task.title
        $title.FontSize = 14
        $title.TextWrapping = 'Wrap'
        $title.Foreground = [Windows.Media.Brushes]::SaddleBrown
        [void]$tasks.Children.Add($title)
        $source = [Windows.Controls.TextBlock]::new()
        $source.Text = [string]$task.byline
        $source.FontSize = 12
        $source.Foreground = [Windows.Media.BrushConverter]::new().ConvertFromString('#705638')
        $source.TextWrapping = 'Wrap'
        $source.Margin = '0,3,0,0'
        [void]$tasks.Children.Add($source)
        $detail = [Windows.Controls.TextBlock]::new()
        $stamp = [DateTimeOffset]::FromUnixTimeMilliseconds([long]$task.due).ToOffset([TimeSpan]::FromHours(8))
        $detail.Text = "$($task.level)h 提醒   ·   截止 $($stamp.ToString('MM/dd HH:mm'))"
        $detail.Foreground = [Windows.Media.Brushes]::Chocolate
        $detail.Margin = '0,3,0,12'
        $line = [Windows.Controls.DockPanel]::new()
        $ignore = [Windows.Controls.Button]::new()
        $ignore.Content = '忽略'
        $ignore.Tag = $task.id
        $ignore.Padding = '8,2'
        $ignore.Margin = '0,0,0,8'
        $ignore.Background = [Windows.Media.Brushes]::Cornsilk
        $ignore.Add_Click({
            [Console]::WriteLine('IGNORE ' + $this.Tag)
            [Console]::Out.Flush()
        })
        [Windows.Controls.DockPanel]::SetDock($ignore,'Right')
        [void]$line.Children.Add($ignore)
        [void]$line.Children.Add($detail)
        [void]$tasks.Children.Add($line)
    }
    $orb.BeginAnimation([Windows.UIElement]::OpacityProperty, $null)
    if ($script:acks.Count -gt 0) {
        $bubble.Visibility = 'Visible'
        $flash = [Windows.Media.Animation.DoubleAnimation]::new()
        $flash.From = 1
        $flash.To = 0.5
        $flash.Duration = [Windows.Duration]::new([TimeSpan]::FromMilliseconds(800))
        $flash.AutoReverse = $true
        $flash.RepeatBehavior = [Windows.Media.Animation.RepeatBehavior]::new([double]4)
        $orb.BeginAnimation([Windows.UIElement]::OpacityProperty, $flash)
    } else {
        $bubble.Visibility = 'Collapsed'
    }
    $window.UpdateLayout()
    Set-BallPosition
}
$pipeReader = [IO.StreamReader]::new([Console]::OpenStandardInput(), [Text.Encoding]::UTF8)
$script:pendingLine = $pipeReader.ReadLineAsync()
$timer = [Windows.Threading.DispatcherTimer]::new()
$timer.Interval = [TimeSpan]::FromMilliseconds(400)
$timer.Add_Tick({
    if (-not (Get-Process -Id $OwnerProcess -ErrorAction SilentlyContinue)) { $window.Close(); return }
    if ($script:pendingLine.IsCompleted) {
        $line = $script:pendingLine.Result
        if ($null -eq $line) { $window.Close(); return }
        Show-Reminders (ConvertFrom-Json -InputObject $line)
        $script:pendingLine = $pipeReader.ReadLineAsync()
    }
})
$timer.Start()
[void]$window.ShowDialog()
$timer.Stop()
