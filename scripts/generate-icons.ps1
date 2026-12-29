# generate-icons.ps1 — Generates supersampled layered icons (16, 32, 48, 128)
# Uses relative repo paths; no hardcoded Desktop locations.

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

function New-RoundedRectPath {
    param(
        [float]$x,
        [float]$y,
        [float]$w,
        [float]$h,
        [float]$r
    )
    $d = $r * 2.0
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function New-CassetteIconBitmap {
    param([int]$size)

    # Render at 512px then downsample for crisp curves across every size
    $S = 512
    $isTiny = ($size -le 16)
    $canvas = New-Object System.Drawing.Bitmap($S, $S, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($canvas)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    # 1. Rounded squircle tile (distinct on both light and dark browser toolbars)
    $tilePad = if ($isTiny) { [float]8.0 } else { [float]20.0 }
    $tileSize = $S - ($tilePad * 2)
    $tileRadius = [float]($tileSize * 0.24)
    $tilePath = New-RoundedRectPath -x $tilePad -y $tilePad -w $tileSize -h $tileSize -r $tileRadius

    $tileEnd = [float]($S - $tilePad)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        (New-Object System.Drawing.PointF($tilePad, $tilePad)),
        (New-Object System.Drawing.PointF($tileEnd, $tileEnd)),
        [System.Drawing.Color]::FromArgb(255, 36, 36, 42),
        [System.Drawing.Color]::FromArgb(255, 16, 16, 20)
    )
    $g.FillPath($bgBrush, $tilePath)
    $bgBrush.Dispose()

    # Clip ambient glow & sheen to tile
    $g.SetClip($tilePath)

    # Warm Cassette Vermilion ambient bloom (smooth cubic falloff inside bounds)
    $glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $glowPath.AddEllipse(80, 90, 440, 440)
    $pgb = New-Object System.Drawing.Drawing2D.PathGradientBrush($glowPath)
    $cb1 = New-Object System.Drawing.Drawing2D.ColorBlend(4)
    $cb1.Positions = [float[]]@(0.0, 0.35, 0.7, 1.0)
    $cb1.Colors = [System.Drawing.Color[]]@(
        [System.Drawing.Color]::FromArgb(0, 224, 62, 36),
        [System.Drawing.Color]::FromArgb(24, 224, 62, 36),
        [System.Drawing.Color]::FromArgb(95, 224, 62, 36),
        [System.Drawing.Color]::FromArgb(145, 232, 68, 38)
    )
    $pgb.InterpolationColors = $cb1
    $g.FillPath($pgb, $glowPath)
    $pgb.Dispose()
    $glowPath.Dispose()

    # Subtle diagonal specular wash across top-left (spans full tile, fades smoothly to 0)
    $sheenBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        (New-Object System.Drawing.PointF($tilePad, $tilePad)),
        (New-Object System.Drawing.PointF($tileEnd, $tileEnd)),
        [System.Drawing.Color]::FromArgb(40, 255, 255, 255),
        [System.Drawing.Color]::FromArgb(0, 255, 255, 255)
    )
    $sheenBlend = New-Object System.Drawing.Drawing2D.ColorBlend(3)
    $sheenBlend.Positions = [float[]]@(0.0, 0.55, 1.0)
    $sheenBlend.Colors = [System.Drawing.Color[]]@(
        [System.Drawing.Color]::FromArgb(36, 255, 255, 255),
        [System.Drawing.Color]::FromArgb(0, 255, 255, 255),
        [System.Drawing.Color]::FromArgb(0, 255, 255, 255)
    )
    $sheenBrush.InterpolationColors = $sheenBlend
    $g.FillPath($sheenBrush, $tilePath)
    $sheenBrush.Dispose()

    # 2. Specular glass rim highlight (top-left bright, bottom-right subtle; skip thin rim at 16px)
    if (-not $isTiny) {
        $rimBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
            (New-Object System.Drawing.PointF($tilePad, $tilePad)),
            (New-Object System.Drawing.PointF($tileEnd, $tileEnd)),
            [System.Drawing.Color]::FromArgb(115, 255, 255, 255),
            [System.Drawing.Color]::FromArgb(32, 255, 255, 255)
        )
        $rimPen = New-Object System.Drawing.Pen($rimBrush, 7.0)
        $g.DrawPath($rimPen, $tilePath)
        $rimPen.Dispose()
        $rimBrush.Dispose()
    }

    # 3. Layered Cassette body
    $cx = if ($isTiny) { 58.0 } else { 82.0 }
    $cw = $S - ($cx * 2)
    $ch = if ($isTiny) { 268.0 } else { 236.0 }
    $cy = ($S - $ch) / 2.0 + 4.0
    $cr = if ($isTiny) { 38.0 } else { 36.0 }

    $bodyPath = New-RoundedRectPath -x $cx -y $cy -w $cw -h $ch -r $cr
    $bodyEndY = [float]($cy + $ch)
    $bodyBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        (New-Object System.Drawing.PointF($cx, $cy)),
        (New-Object System.Drawing.PointF($cx, $bodyEndY)),
        [System.Drawing.Color]::FromArgb(255, 250, 250, 252),
        [System.Drawing.Color]::FromArgb(255, 224, 224, 232)
    )
    $g.FillPath($bodyBrush, $bodyPath)
    $bodyBrush.Dispose()
    $bodyPath.Dispose()

    # Dark tape window recess inside cassette
    $winPadX = if ($isTiny) { [float]26.0 } else { [float]34.0 }
    $winPadY = if ($isTiny) { [float]38.0 } else { [float]34.0 }
    $wx = $cx + $winPadX
    $ww = $cw - ($winPadX * 2.0)
    $wy = $cy + $winPadY
    $wh = if ($isTiny) { 128.0 } else { 112.0 }
    $wr = 22.0
    $winPath = New-RoundedRectPath -x $wx -y $wy -w $ww -h $wh -r $wr
    $winBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 24, 24, 29))
    $g.FillPath($winBrush, $winPath)
    $winBrush.Dispose()
    $winPath.Dispose()

    # Dual tape reels inside window
    $reelY = $wy + ($wh / 2.0)
    $r1x = $wx + ($ww * 0.27)
    $r2x = $wx + ($ww * 0.73)
    $reelR = if ($isTiny) { 38.0 } else { 34.0 }
    $holeR = if ($isTiny) { 14.0 } else { 12.0 }

    # Tape ribbon connecting reels
    $tapeWidth = if ($isTiny) { [float]14.0 } else { [float]10.0 }
    $tapePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(220, 140, 140, 152), $tapeWidth)
    $g.DrawLine($tapePen, $r1x, $reelY + ($reelR * 0.48), $r2x, $reelY + ($reelR * 0.48))
    $tapePen.Dispose()

    # Left reel (neutral bright ring)
    $leftOuter = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 240, 240, 245))
    $g.FillEllipse($leftOuter, $r1x - $reelR, $reelY - $reelR, $reelR * 2, $reelR * 2)
    $leftOuter.Dispose()

    $holeBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 24, 24, 29))
    $g.FillEllipse($holeBrush, $r1x - $holeR, $reelY - $holeR, $holeR * 2, $holeR * 2)

    # Right reel (Cassette Vermilion signature accent!)
    $rightOuter = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 232, 66, 38))
    $g.FillEllipse($rightOuter, $r2x - $reelR, $reelY - $reelR, $reelR * 2, $reelR * 2)
    $rightOuter.Dispose()

    $g.FillEllipse($holeBrush, $r2x - $holeR, $reelY - $holeR, $holeR * 2, $holeR * 2)
    $holeBrush.Dispose()

    # Bottom cassette trapezoid notch (adds unmistakable analog silhouette at 32/48/128)
    if (-not $isTiny) {
        $tx1 = [float]($cx + 68.0)
        $tx2 = [float]($cx + $cw - 68.0)
        $tx3 = [float]($cx + $cw - 48.0)
        $tx4 = [float]($cx + 48.0)
        $ty1 = [float]($cy + $ch - 48.0)
        $ty2 = [float]($cy + $ch + 2.0)
        $trapPoints = [System.Drawing.PointF[]]@(
            (New-Object System.Drawing.PointF($tx1, $ty1)),
            (New-Object System.Drawing.PointF($tx2, $ty1)),
            (New-Object System.Drawing.PointF($tx3, $ty2)),
            (New-Object System.Drawing.PointF($tx4, $ty2))
        )
        $trapBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 32, 32, 38))
        $g.FillPolygon($trapBrush, $trapPoints)
        $trapBrush.Dispose()

        $pinBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(230, 224, 224, 232))
        $g.FillEllipse($pinBrush, [float]($cx + 96.0), [float]($cy + $ch - 30.0), [float]18.0, [float]18.0)
        $g.FillEllipse($pinBrush, [float]($cx + $cw - 114.0), [float]($cy + $ch - 30.0), [float]18.0, [float]18.0)
        $pinBrush.Dispose()
    } else {
        # Crisp bar detail for 16px legibility
        $barBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 32, 32, 38))
        $g.FillRectangle($barBrush, [float]($cx + 76.0), [float]($cy + $ch - 52.0), [float]($cw - 152.0), [float]32.0)
        $barBrush.Dispose()
    }

    $g.ResetClip()
    $tilePath.Dispose()
    $g.Dispose()

    # Downsample to target size using high-quality bicubic
    $out = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $og = [System.Drawing.Graphics]::FromImage($out)
    $og.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $og.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $og.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $og.DrawImage($canvas, 0, 0, $size, $size)
    $og.Dispose()
    $canvas.Dispose()

    return $out
}

$outDir = Join-Path $PSScriptRoot '..\extension\icons'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

foreach ($s in @(16, 32, 48, 128)) {
    $bmp = New-CassetteIconBitmap -size $s
    $target = Join-Path $outDir "icon$s.png"
    $bmp.Save($target, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "Generated $target"
}
