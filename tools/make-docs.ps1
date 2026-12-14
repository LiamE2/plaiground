<#
  Regenerates the screenshots in docs\ from the running test server.
    1. Start the server:  powershell -NoProfile -ExecutionPolicy Bypass -File tools\serve.ps1 -Port 8765
    2. Run this:          powershell -NoProfile -ExecutionPolicy Bypass -File tools\make-docs.ps1 [-Only home,modes] [-Out <folder>] [-List]
  Each job in $jobs is one image: the scene (tests\scenario.html ?do=...), the viewport (w x h) and where to cut it:
    rect = a CSS selector whose box is cropped out (pad = a margin around it, padT / padB = a different margin above / below it, maxH = a height limit),
    crop = "x,y,w,h" in pixels (for the few shots that have no element of their own), or neither for the whole viewport,
    fit  = cut the bottom this many pixels below the last thing on the page (found by looking for a stretch of plain white; gap = how
           tall that stretch is, 70 by default), so pages of a changing height (random puzzles) never come out cut or with the footer,
    ok   = "x,y" inside the finished image, which must be white: a dialog that is still fading in is shot again (up to 4 times).
  Puzzles, check-in questions and packs that the game picks at random (and the live 'challenge ends in' clock on Home) differ a little from run to run.
  The page is always tests\scenario.html, which runs the game in the test save slot (?ns=test): nothing here can touch a real save.
  Never point a screenshot at the plain game address. The scratch files (and the throwaway Chrome profiles that tools\shot.ps1 makes) go to
  $env:TEMP\fd-docs and are removed at the end. Keep the viewport (h) taller than the crop: the page ends at the viewport, and anything
  beyond it would be the grey scenario page, so a crop that runs into the bottom of the viewport is reported.
#>
param(
  [string[]]$Only = @(),
  [string]$Project = '',
  [string]$Out = '',
  [string]$Base = 'http://localhost:8765',
  [switch]$List
)
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class FdScan {
  // Looks down columns x0..x1-1 from row y0 to row y1-1 and returns the last row that has anything in it before a stretch of
  // "gap" plain white rows (or the last row there is when the page runs on to the bottom). -1 when everything is white.
  public static int ContentEnd(Bitmap bmp, int x0, int x1, int y0, int y1, int gap) {
    int w = bmp.Width, h = bmp.Height;
    if (x0 < 0) x0 = 0;
    if (x1 > w) x1 = w;
    if (y1 > h) y1 = h;
    BitmapData d = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    try {
      int stride = Math.Abs(d.Stride);
      byte[] row = new byte[stride];
      int last = -1, run = 0;
      for (int y = y0; y < y1; y++) {
        Marshal.Copy(IntPtr.Add(d.Scan0, y * d.Stride), row, 0, stride);
        bool white = true;
        for (int x = x0; x < x1; x++) { int i = x * 4; if (row[i] < 250 || row[i + 1] < 250 || row[i + 2] < 250) { white = false; break; } }
        if (white) { run++; if (run >= gap && last >= 0) return last; }
        else { last = y; run = 0; }
      }
      return last;
    } finally { bmp.UnlockBits(d); }
  }
}
'@
if (-not $Project) { $Project = Split-Path -Parent $PSScriptRoot }
if (-not $Out) { $Out = Join-Path $Project 'docs' }
$shot = Join-Path $Project 'tools\shot.ps1'
$tmp = Join-Path $env:TEMP 'fd-docs'

# n = file name, q = scenario query, w/h = viewport, rect/pad/padB/maxH or crop = where to cut, fit/gap = where the page ends,
# ok = a point that must be white, b = virtual time budget in ms (default 40000)
$jobs = @(
  # Home
  @{ n = 'home';                   q = 'do=sam&hash=/';                                        w = 1136; h = 1020; crop = '0,0,1136,990' },
  @{ n = 'modes';                  q = 'do=sam&hash=/';                                        w = 1264; h = 1600; rect = '.mode-grid'; pad = 4; padB = 0 },
  @{ n = 'pip-news';               q = 'do=pipnote&kind=news';                                 w = 1136; h = 704;  crop = '0,0,1136,620' },
  @{ n = 'pip-checkin';            q = 'do=pipnote&kind=checkin';                              w = 1136; h = 704;  crop = '0,0,1136,620' },
  # the Daily Challenge, the locks, game setup screens, Packs
  @{ n = 'daily-ready';            q = 'do=ready';                                             w = 1136; h = 900;  fit = 36 },
  @{ n = 'locked-nav';             q = 'do=locked';                                            w = 1136; h = 704;  crop = '264,0,872,74' },
  @{ n = 'feature-hunt';           q = 'do=sam&assess=best&hash=/hunt';                        w = 1264; h = 900;  fit = 36 },
  @{ n = 'free-play';              q = 'do=sam&assess=best&hash=/free';                        w = 1264; h = 1000; fit = 36 },
  @{ n = 'prompt-pick-setup';      q = 'do=sam&assess=best&hash=/prompts';                     w = 1264; h = 900;  fit = 36 },
  @{ n = 'prompt-pick-guide';      q = 'do=sam&hash=/prompts&click=.pl-recipe-link';           w = 1264; h = 900;  rect = 'dialog[open] .dlg-card'; pad = 30; ok = @(40, 90) },
  @{ n = 'how-to-play';            q = 'do=howto&welcome=1&still=1&hash=/hunt';                w = 1264; h = 900;  rect = 'dialog[open] .dlg-card'; pad = 30; ok = @(40, 90) },
@{ n = 'how-to-text';            q = 'do=howtotext&hash=/hunt&kind=hunt';                    w = 1264; h = 900;  rect = 'dialog[open] .dlg-card'; pad = 30 },
  @{ n = 'packs';                  q = 'do=sam&hash=/packs';                                   w = 1264; h = 940;  crop = '0,0,1264,906' },
  # games in play and their results
  @{ n = 'hunt-result';            q = 'do=win&today=2026-11-16';                              w = 1264; h = 960;  crop = '0,100,1264,830' },
  @{ n = 'play-mobile';            q = 'do=mid&type=cop&today=2026-11-16';                     w = 390;  h = 844 },
  @{ n = 'scenario-match';         q = 'do=qmid&kind=match&n=3';                               w = 1120; h = 1200; fit = 36 },
  @{ n = 'prompt-pick';            q = 'do=qmid&kind=prompt&n=5';                              w = 1104; h = 1700; fit = 36 },
  @{ n = 'rounds-results';         q = 'do=rounds&play=1&n=3';                                 w = 1264; h = 1900; rect = '.rounds-summary'; pad = 8; fit = 8; b = 90000 },
  @{ n = 'prompt-pick-results';    q = 'do=prompts&n=3';                                       w = 1264; h = 1900; rect = '.speed-summary'; pad = 8; fit = 8; b = 90000 },
  # Feature Library
  @{ n = 'book';                   q = 'do=sam&hash=/library';                                 w = 1264; h = 944 },
  @{ n = 'library-pathway';        q = 'do=journey&n=4';                                       w = 1264; h = 1500; rect = '.journey'; pad = 8 },
  @{ n = 'library-timeline';       q = 'do=journey&open=1';                                    w = 1264; h = 1500; rect = '.journey'; pad = 8 },
  @{ n = 'feature-tracker';        q = 'do=sam&hash=/library&click=.mtile';                    w = 1264; h = 1750; rect = '.tracker'; pad = 0 },
  @{ n = 'book-cards';             q = 'do=sam&hash=/library';                                 w = 1264; h = 1700; rect = '#bk-grid'; pad = 4; maxH = 458 },
  @{ n = 'book-detail';            q = 'do=bookdetail';                                        w = 1264; h = 1000; rect = 'dialog[open] .dlg-card'; pad = 12; ok = @(20, 70) },
  # profile, leaderboard, settings, What's New, the More sheet
  @{ n = 'profile';                q = 'do=sam&assess=best&hash=/profile';                     w = 1136; h = 1900; crop = '0,0,1136,1662' },
  @{ n = 'profile-calendar';       q = 'do=sam&hash=/profile';                                 w = 1264; h = 1400; rect = '.stats-top'; pad = 0 },
  @{ n = 'profile-name-edit';      q = 'do=sam&hash=/profile&click=%23pf-pen';                 w = 1136; h = 700;  rect = '.stats-head'; pad = 10 },
  @{ n = 'profile-pictures';       q = 'do=sam&pictures=most&hash=/profile&click=%23pf-avatar-btn|dialog.dlg-pics%20.dlg-card'; w = 1136; h = 900; rect = 'dialog.dlg-pics .dlg-card'; pad = 14; ok = @(24, 120); b = 90000 },
  @{ n = 'profile-menu';           q = 'do=sam&hash=/&click=%23pmenu-btn';                     w = 1136; h = 704;  crop = '540,0,596,400' },
  @{ n = 'leaderboard-pages';      q = 'do=sam&hash=/leaderboard&crowd=35&page=2';             w = 1136; h = 1500; rect = '#lb-panel'; pad = 8; b = 90000 },
  @{ n = 'settings';               q = 'do=sam&hash=/settings';                                w = 1136; h = 1800; fit = 36 },
  @{ n = 'microsoft-updates';      q = 'do=msupdates';                                        w = 1136; h = 1300; rect = 'dialog[open] .dlg-card'; pad = 12 },
  @{ n = 'whats-new';              q = 'do=changelog';                                         w = 1136; h = 1500; rect = 'dialog[open] .dlg-card'; pad = 12 },
  @{ n = 'more-sheet';             q = 'do=more&gates=on';                                     w = 390;  h = 844;  crop = '0,450,390,394' },
  # Pip, the welcome, the demo, the rank-up scene
  @{ n = 'welcome';                q = 'do=welcome';                                           w = 1136; h = 1000; rect = 'dialog[open] .dlg-card'; pad = 24 },
  @{ n = 'welcome-done';           q = 'do=welcome&name=Sam';                                  w = 1136; h = 1000; rect = 'dialog[open] .dlg-card'; pad = 24 },
  @{ n = 'demo-daily';             q = 'do=tour&step=2';                                       w = 1136; h = 900;  b = 90000 },
  @{ n = 'demo-profile';           q = 'do=tour&step=6';                                       w = 1136; h = 720;  b = 90000 },
  @{ n = 'demo-hunt';              q = 'do=tour&demo=hunt&still=1&at=2';                          w = 1136; h = 900;  b = 90000 },
  @{ n = 'rank-up-fill';           q = 'do=rankup&rank=3&at=800';                              w = 900;  h = 620;  crop = '150,70,600,480' },
  @{ n = 'rank-up-touch';          q = 'do=rankup&rank=3&at=2330';                             w = 900;  h = 620;  crop = '150,70,600,480' },
  @{ n = 'rank-up';                q = 'do=rankup&rank=7';                                     w = 900;  h = 620;  crop = '150,70,600,480' },
  # Knowledge Check-in
  @{ n = 'knowledge-intro';        q = 'do=kt&step=intro';                                     w = 1136; h = 1000; fit = 36 },
  @{ n = 'knowledge-tried';        q = 'do=kt&step=exp&tick=chat,comms,docs'; w = 1136; h = 1320; crop = '0,0,1136,1278' },
  @{ n = 'knowledge-scenario-new'; q = 'do=kt&step=scenario';                                  w = 1136; h = 1100; fit = 36; b = 90000 },
  @{ n = 'knowledge-feature';      q = 'do=kt&step=feature';                                   w = 1136; h = 1000; fit = 36; b = 120000 },
  @{ n = 'knowledge-profile';      q = 'do=kt&step=done&second=1&admin=1';                w = 1136; h = 2400; rect = '.kt'; pad = 12; padT = 0; b = 120000 },
  @{ n = 'knowledge-review';       q = 'do=kt&step=done&stage=3&admin=1&how=mixed&review=1'; w = 1136; h = 2600; rect = '#ar'; pad = 8; maxH = 1250; b = 120000 },
  @{ n = 'monthly-checkin';        q = 'do=monthly';                                           w = 1136; h = 720;  rect = 'dialog[open] .dlg-card'; pad = 24 },
  @{ n = 'made-for-you';           q = 'do=kt&step=done&miss=1&packs=1';                       w = 1136; h = 1172; b = 120000 },
  # the link-preview card used by index.html
  @{ n = 'knowledge-access';       q = 'do=kt&step=access';                                    w = 1136; h = 1100; fit = 36 },
@{ n = 'library-access';         q = 'do=sam&hash=/library&access=studio-off';               w = 1264; h = 1500; rect = '.tracker'; pad = 8 },
@{ n = 'access-dialog';          q = 'do=sam&hash=/library&access=studio-off&click=%23bk-access'; w = 1136; h = 1000; rect = 'dialog[open] .dlg-card'; pad = 12; b = 90000 },
@{ n = 'social-card';            q = 'do=social';                                            w = 1280; h = 900;  crop = '0,0,1200,630' }
)

$Only = @($Only | ForEach-Object { $_ -split ',' } | Where-Object { $_ })
if ($List) { $jobs | ForEach-Object { '{0,-24} {1}  ({2} x {3})' -f $_.n, $_.q, $_.w, $_.h }; return }
if ($Only.Count) {
  $bad = $Only | Where-Object { $n = $_; -not ($jobs | Where-Object { $_.n -eq $n }) }
  if ($bad) { throw ('No such job: ' + ($bad -join ', ') + '. Run with -List to see them.') }
  $jobs = $jobs | Where-Object { $Only -contains $_.n }
}
try { $null = Invoke-WebRequest -UseBasicParsing -TimeoutSec 8 "$Base/tests/scenario.html" } catch { throw "The test server is not answering on $Base. Start it with: powershell -NoProfile -ExecutionPolicy Bypass -File tools\serve.ps1 -Port 8765" }
New-Item -ItemType Directory -Force $tmp | Out-Null
New-Item -ItemType Directory -Force $Out | Out-Null

# wait until the headless browsers that shot.ps1 started (their profile folder is called fd-shot-...) have gone
function Wait-Shot {
  for ($i = 0; $i -lt 150; $i++) {
    $left = @(Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='msedge.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like '*fd-shot-*' })
    if (-not $left.Count) { return }
    Start-Sleep -Milliseconds 200
  }
}
function Run-Shot($url, $w, $h, $file, $budget, [switch]$Dom) {
  Wait-Shot
  if ($Dom) { & $shot -Url $url -Out $file -Width ($w + 16) -Height ($h + 16) -Budget $budget -Dom } else { & $shot -Url $url -Out $file -Width ($w + 16) -Height ($h + 16) -Budget $budget }
  Wait-Shot; Start-Sleep -Milliseconds 200
}

try {
  foreach ($j in $jobs) {
    $budget = if ($j.b) { [int]$j.b } else { 40000 }
    $gap = if ($j.gap) { [int]$j.gap } else { 70 }
    $sceneUrl = "$Base/tests/scenario.html?w=$($j.w)&h=$($j.h)&$($j.q)"
    $png = Join-Path $tmp ($j.n + '.png')
    $box = $null
    if ($j.rect) {
      $dom = Join-Path $tmp ($j.n + '.html'); Remove-Item $dom -ErrorAction SilentlyContinue
      Run-Shot ($sceneUrl + '&rect=' + [Uri]::EscapeDataString($j.rect)) $j.w $j.h $dom $budget -Dom
      $text = if (Test-Path $dom) { [IO.File]::ReadAllText($dom) } else { '' }
      $m = [regex]::Match($text, '<title>RECT (-?\d+) (-?\d+) (\d+) (\d+)</title>')
      if ($m.Success) { $box = @([int]$m.Groups[1].Value, [int]$m.Groups[2].Value, [int]$m.Groups[3].Value, [int]$m.Groups[4].Value) }
      else { $t = [regex]::Match($text, '<title>([^<]*)</title>').Groups[1].Value; Write-Host ("no rect for {0} (page title: {1})" -f $j.n, $t) -ForegroundColor Yellow; continue }
    }
    $attempts = if ($j.ok) { 4 } else { 1 }
    $bmp = $null
    for ($try = 1; $try -le $attempts; $try++) {
      Remove-Item $png -ErrorAction SilentlyContinue
      Run-Shot $sceneUrl $j.w $j.h $png $budget
      if (-not (Test-Path $png)) { break }
      $src = New-Object System.Drawing.Bitmap $png
      # the game's own window is the top left corner of the screenshot: w x h (the rest is the grey page around it)
      $iw = [Math]::Min([int]$j.w, $src.Width); $ih = [Math]::Min([int]$j.h, $src.Height)
      if ($box) {
        $pad = [int]$j.pad; $padT = if ($j.ContainsKey('padT')) { [int]$j.padT } else { $pad }; $padB = if ($j.ContainsKey('padB')) { [int]$j.padB } else { $pad }
        $x = [Math]::Max(0, $box[0] - $pad); $y = [Math]::Max(0, $box[1] - $padT)
        $cw = $box[2] + 2 * $pad; $ch = $box[3] + $padT + $padB
      } elseif ($j.crop) {
        $c = $j.crop.Split(',') | ForEach-Object { [int]$_ }
        $x = $c[0]; $y = $c[1]; $cw = $c[2]; $ch = $c[3]
      } else { $x = 0; $y = 0; $cw = $iw; $ch = $ih }
      if ($j.maxH) { $ch = [Math]::Min($ch, [int]$j.maxH) }
      if ($j.ContainsKey('fit')) {
        $y0 = if ($box) { $y + 20 } else { 80 }
        $end = [FdScan]::ContentEnd($src, $x, [Math]::Min($x + $cw, $iw), $y0, $ih, $gap)
        if ($end -ge 0) { $ch = $end + 1 + [int]$j.fit - $y }
      }
      if ($x + $cw -gt $iw) { $cw = $iw - $x }
      if ($y + $ch -gt $ih) { Write-Host ("  {0}: the crop runs into the bottom of the viewport, raise h" -f $j.n) -ForegroundColor Yellow; $ch = $ih - $y }
      $rect = New-Object System.Drawing.Rectangle $x, $y, $cw, $ch
      $bmp = New-Object System.Drawing.Bitmap $rect.Width, $rect.Height
      $g = [System.Drawing.Graphics]::FromImage($bmp)
      $g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $rect.Width, $rect.Height), $rect, [System.Drawing.GraphicsUnit]::Pixel)
      $g.Dispose(); $src.Dispose()
      if (-not $j.ok) { break }
      $px = $bmp.GetPixel([int]$j.ok[0], [int]$j.ok[1])
      if ($px.R -ge 245 -and $px.G -ge 245 -and $px.B -ge 245) { break }
      if ($try -lt $attempts) { Write-Host ("  {0}: the dialog was still fading in, shooting again" -f $j.n) -ForegroundColor Yellow; $bmp.Dispose(); $bmp = $null }
      else { Write-Host ("  {0}: still not settled after {1} tries, look at it" -f $j.n, $attempts) -ForegroundColor Yellow }
    }
    if (-not $bmp) { Write-Host ("no screenshot for " + $j.n) -ForegroundColor Red; continue }
    $dest = Join-Path $Out ($j.n + '.png'); $bmp.Save($dest, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
    Write-Host ("{0,-24} {1}x{2}  {3:N0} bytes" -f $j.n, $rect.Width, $rect.Height, (Get-Item $dest).Length)
  }
} finally {
  Wait-Shot
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
