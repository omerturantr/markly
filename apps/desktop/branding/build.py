"""Markly brand sources -> SVGs. Run generate.sh to rasterise every icon and Store asset."""
from pathlib import Path
OUT = Path(__file__).parent / "svg"; OUT.mkdir(exist_ok=True)

M = ("M300 720 C 300 520, 300 360, 330 330 C 360 300, 400 330, 430 390 L 512 560 "
     "L 594 390 C 624 330, 664 300, 694 330 C 724 360, 724 520, 724 720")
W = 150

def defs_ink():
    return '''<linearGradient id="ink" gradientUnits="userSpaceOnUse" x1="300" y1="300" x2="724" y2="740">
<stop offset="0" stop-color="#FF7A59"/><stop offset=".55" stop-color="#FF2E7E"/><stop offset="1" stop-color="#B12CFF"/></linearGradient>'''

def tube(shadow=True):
    """Inflated glossy 'M' in the 1024 icon space."""
    reg = 'filterUnits="userSpaceOnUse" x="-300" y="-300" width="1624" height="1624"'
    d = f'''<filter id="bl" {reg}><feGaussianBlur stdDeviation="{W*.16}"/></filter>
<filter id="bs" {reg}><feGaussianBlur stdDeviation="{W*.05}"/></filter>
<filter id="sh" {reg}><feGaussianBlur stdDeviation="{W*.35}"/></filter>
<mask id="mm" maskUnits="userSpaceOnUse" x="-300" y="-300" width="1624" height="1624"><path d="{M}" fill="none" stroke="#fff" stroke-width="{W}" stroke-linecap="round" stroke-linejoin="round"/></mask>'''
    s = 'fill="none" stroke-linecap="round" stroke-linejoin="round"'
    b = ''
    if shadow:
        b += f'<path d="{M}" transform="translate(0 {W*.45:.0f})" {s} stroke="#000" stroke-opacity=".45" stroke-width="{W}" filter="url(#sh)"/>'
    b += f'''<path d="{M}" {s} stroke="url(#ink)" stroke-width="{W}"/>
<g mask="url(#mm)">
<path d="{M}" transform="translate({W*.12:.0f} {W*.2:.0f})" {s} stroke="#9A1458" stroke-opacity=".9" stroke-width="{W*.6:.0f}" filter="url(#bl)"/>
<path d="{M}" transform="translate({-W*.16:.0f} {-W*.2:.0f})" {s} stroke="#FFD3E6" stroke-opacity=".5" stroke-width="{W*.4:.0f}" filter="url(#bl)"/>
<path d="{M}" transform="translate({-W*.2:.0f} {-W*.27:.0f})" {s} stroke="#fff" stroke-opacity=".75" stroke-width="{W*.08:.0f}" filter="url(#bs)"/>
</g>'''
    return d, b

BG = '''<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2B2347"/><stop offset="1" stop-color="#0F0C1C"/></linearGradient>
<radialGradient id="spot" cx=".5" cy=".42" r=".55"><stop offset="0" stop-color="#6D3BFF" stop-opacity=".45"/><stop offset="1" stop-color="#6D3BFF" stop-opacity="0"/></radialGradient>
<linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>'''

def svg(w, h, defs, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><defs>{defs}</defs>{body}</svg>\n'

def icon(pad=0):
    """App icon; pad = transparent margin in icon units (for Windows tiles)."""
    d, b = tube()
    s = 1024 + 2 * pad
    body = (f'<g transform="translate({pad} {pad})">'
            '<rect width="1024" height="1024" rx="232" fill="url(#bg)"/>'
            '<rect width="1024" height="1024" rx="232" fill="url(#spot)"/>'
            f'{b}<rect x="3" y="3" width="1018" height="1018" rx="229" fill="url(#sheen)"/>'
            '<rect x="4" y="4" width="1016" height="1016" rx="228" fill="none" stroke="#fff" stroke-opacity=".10" stroke-width="6"/></g>')
    return svg(s, s, BG + defs_ink() + d, body)

def scene(w, h, scale, cy, title=None, tag=None):
    """Full-bleed artwork (Store box/poster art)."""
    d, b = tube()
    tx, ty = w / 2 - 512 * scale, cy - 540 * scale
    body = (f'<rect width="{w}" height="{h}" fill="url(#bg)"/>'
            f'<radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="{w/2}" cy="{cy - 80*scale:.0f}" r="{w*.62:.0f}">'
            '<stop offset="0" stop-color="#6D3BFF" stop-opacity=".45"/><stop offset="1" stop-color="#6D3BFF" stop-opacity="0"/></radialGradient>'
            f'<rect width="{w}" height="{h}" fill="url(#glow)"/>'
            f'<g transform="translate({tx:.1f} {ty:.1f}) scale({scale})">{b}</g>')
    if title:
        body += (f'<text x="{w/2}" y="{cy + 560*scale}" text-anchor="middle" font-family="Inter, sans-serif" '
                 f'font-weight="700" font-size="{w*.13:.0f}" fill="#fff" letter-spacing="-2">{title}</text>')
    if tag:
        body += (f'<text x="{w/2}" y="{cy + 560*scale + w*.09:.0f}" text-anchor="middle" font-family="Inter, sans-serif" '
                 f'font-weight="500" font-size="{w*.042:.0f}" fill="#C9C2E6">{tag}</text>')
    return svg(w, h, BG + defs_ink() + d, body)

def template():
    """Monochrome macOS menu-bar template glyph."""
    return svg(1024, 1024, '', f'<path d="{M}" transform="translate(0 -13)" fill="none" stroke="#000" stroke-width="{W+30}" stroke-linecap="round" stroke-linejoin="round"/>')

files = {
    "icon.svg": icon(),
    "tile.svg": icon(pad=160),
    "wide.svg": None,
    "box-art.svg": scene(2160, 2160, 1.9, 1060),
    "poster-art.svg": scene(1440, 2160, 1.15, 860, "Markly", "Draw on your screen"),
    "tray-template.svg": template(),
}
# wide tile: icon centred on transparent 310x150 canvas
files["wide.svg"] = svg(2067, 1000, BG + defs_ink() + tube()[0],
    icon(pad=0).split("<defs>")[1].split("</defs>")[1].replace("</svg>\n", "").replace(
        'transform="translate(0 0)"', 'transform="translate(615 50) scale(0.8789)"'))
for n, c in files.items(): (OUT / n).write_text(c)
print("svgs:", ", ".join(files))
