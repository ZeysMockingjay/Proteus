// The Proteus glass look.
//
// This only restyles the web client. It is added as an adopted style sheet, which comes
// after the page's own styles and after a theme set on the server, and which the page
// cannot drop when it redraws itself.
//
// There are two looks, in Client Settings and in the display settings of Jellyfin: "Proteus" is
// this one. "Legacy Jellyfin" is the dark look that Jellyfin has without any theme, and so it
// also leaves out the theme of the server. (The setting is still called "glassLook" inside.)
//
// Live blur is expensive on small GPUs, so surfaces are mostly see-through white with a
// thin light line, and only small or short-lived ones blur what is behind them.
(() => {
    // The picture is proteus/banner.svg
    const drawing = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 240" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(120 122) scale(0.92) translate(-120 -111)"><defs><linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="120" y2="130"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="gather" gradientUnits="userSpaceOnUse" cx="128" cy="182" r="46"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".45" stop-color="#e6f0fb" stop-opacity=".22"/><stop offset="1" stop-color="#dbe8f6" stop-opacity="0"/></radialGradient><filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="11"/></filter></defs><g filter="url(#glow)" opacity=".3"><path d="M120.00 8C126.10 30 163.92 118 176.12 152L141.96 146C135.86 118 123.66 64 120.00 48Z" fill="#8895a4"/><path d="M176.12 152C161.48 160 137.08 170 120.00 214L120.00 186C126.10 164 135.86 152 141.96 146Z" fill="#5c6e83"/><path d="M120.00 48C123.66 64 135.86 118 141.96 146L120.00 140Z" fill="#a6afbb"/><path d="M120.00 140L141.96 146C135.86 152 126.10 164 120.00 186Z" fill="#8c98a7"/><path d="M120.00 8C113.90 30 76.08 118 63.88 152L98.04 146C104.14 118 116.34 64 120.00 48Z" fill="#c4cbd2"/><path d="M63.88 152C78.52 160 102.92 170 120.00 214L120.00 186C113.90 164 104.14 152 98.04 146Z" fill="#7d8b9c"/><path d="M120.00 48C116.34 64 104.14 118 98.04 146L120.00 140Z" fill="#eff1f3"/><path d="M120.00 140L98.04 146C104.14 152 113.90 164 120.00 186Z" fill="#9ba6b3"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#gather)"/><path d="M120.00 8L120.00 48M176.12 152L141.96 146L120.00 140M120.00 48C123.66 64 135.86 118 141.96 146C135.86 152 126.10 164 120.00 186M120.00 8L120.00 48M63.88 152L98.04 146L120.00 140M120.00 48C116.34 64 104.14 118 98.04 146C104.14 152 113.90 164 120.00 186M120.00 48L120.00 186L120.00 214" stroke="#fff" stroke-opacity=".34" stroke-width="1.1"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" stroke="#fff" stroke-opacity=".9" stroke-width="2.4"/></g><path d="M120.00 8C126.10 30 163.92 118 176.12 152L141.96 146C135.86 118 123.66 64 120.00 48Z" fill="#8895a4"/><path d="M176.12 152C161.48 160 137.08 170 120.00 214L120.00 186C126.10 164 135.86 152 141.96 146Z" fill="#5c6e83"/><path d="M120.00 48C123.66 64 135.86 118 141.96 146L120.00 140Z" fill="#a6afbb"/><path d="M120.00 140L141.96 146C135.86 152 126.10 164 120.00 186Z" fill="#8c98a7"/><path d="M120.00 8C113.90 30 76.08 118 63.88 152L98.04 146C104.14 118 116.34 64 120.00 48Z" fill="#c4cbd2"/><path d="M63.88 152C78.52 160 102.92 170 120.00 214L120.00 186C113.90 164 104.14 152 98.04 146Z" fill="#7d8b9c"/><path d="M120.00 48C116.34 64 104.14 118 98.04 146L120.00 140Z" fill="#eff1f3"/><path d="M120.00 140L98.04 146C104.14 152 113.90 164 120.00 186Z" fill="#9ba6b3"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#gather)"/><path d="M120.00 8L120.00 48M176.12 152L141.96 146L120.00 140M120.00 48C123.66 64 135.86 118 141.96 146C135.86 152 126.10 164 120.00 186M120.00 8L120.00 48M63.88 152L98.04 146L120.00 140M120.00 48C116.34 64 104.14 118 98.04 146C104.14 152 113.90 164 120.00 186M120.00 48L120.00 186L120.00 214" stroke="#fff" stroke-opacity=".34" stroke-width="1.1"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" stroke="#fff" stroke-opacity=".9" stroke-width="2.4"/></g><path transform="translate(221 166)" d="M11.5 0.0 L11.5 -84.2 L42.7 -84.2 Q57.0 -84.2 65.1 -77.2 Q73.2 -70.3 73.2 -58.2 Q73.2 -50.0 69.5 -44.0 Q65.8 -38.1 59.1 -34.9 Q52.3 -31.8 42.7 -31.8 L23.8 -31.8 L23.8 0.0 L11.5 0.0 Z M23.8 -43.2 L42.5 -43.2 Q51.2 -43.2 55.7 -47.0 Q60.4 -50.8 60.4 -58.2 Q60.4 -65.5 55.7 -69.1 Q51.2 -72.8 42.5 -72.8 L23.8 -72.8 L23.8 -43.2 Z M105.9 0.0 L105.9 -84.2 L139.1 -84.2 Q148.1 -84.2 154.6 -81.1 Q161.2 -78.0 164.7 -72.2 Q168.3 -66.5 168.3 -58.8 Q168.3 -53.0 165.7 -48.5 Q163.1 -44.1 158.9 -41.4 Q154.8 -38.8 150.0 -38.4 L149.3 -39.5 Q157.2 -39.5 161.6 -35.9 Q166.1 -32.4 166.7 -24.7 L169.1 0.0 L156.7 0.0 L154.6 -23.1 Q154.2 -28.2 151.1 -30.6 Q148.0 -33.1 140.9 -33.1 L118.2 -33.1 L118.2 0.0 L105.9 0.0 Z M118.2 -44.5 L139.6 -44.5 Q146.9 -44.5 151.2 -48.1 Q155.5 -51.8 155.5 -58.6 Q155.5 -65.5 151.1 -69.1 Q146.8 -72.8 138.5 -72.8 L118.2 -72.8 L118.2 -44.5 Z M238.0 1.9 Q225.8 1.9 217.0 -3.3 Q208.2 -8.7 203.5 -18.5 Q198.8 -28.3 198.8 -42.0 Q198.8 -55.6 203.5 -65.5 Q208.2 -75.4 217.0 -80.8 Q225.8 -86.1 238.0 -86.1 Q250.3 -86.1 259.0 -80.8 Q267.7 -75.4 272.5 -65.5 Q277.2 -55.6 277.2 -42.0 Q277.2 -28.3 272.5 -18.5 Q267.7 -8.7 259.0 -3.3 Q250.3 1.9 238.0 1.9 Z M238.0 -9.5 Q246.3 -9.5 252.2 -13.3 Q258.1 -17.2 261.2 -24.4 Q264.4 -31.8 264.4 -42.0 Q264.4 -52.2 261.2 -59.5 Q258.1 -66.9 252.2 -70.8 Q246.3 -74.7 238.0 -74.7 Q229.8 -74.7 223.9 -70.8 Q217.9 -66.9 214.7 -59.5 Q211.6 -52.2 211.6 -42.0 Q211.6 -31.8 214.7 -24.4 Q217.9 -17.2 223.9 -13.3 Q229.8 -9.5 238.0 -9.5 Z M330.8 0.0 L330.8 -72.8 L305.0 -72.8 L305.0 -84.2 L369.1 -84.2 L369.1 -72.8 L343.1 -72.8 L343.1 0.0 L330.8 0.0 Z M397.9 0.0 L397.9 -84.2 L452.3 -84.2 L452.3 -72.8 L410.2 -72.8 L410.2 -47.8 L450.9 -47.8 L450.9 -36.6 L410.2 -36.6 L410.2 -11.4 L453.2 -11.4 L453.2 0.0 L397.9 0.0 Z M519.6 1.9 Q509.6 1.9 502.3 -1.9 Q494.9 -5.8 490.9 -12.9 Q487.0 -20.0 487.0 -29.6 L487.0 -84.2 L499.3 -84.2 L499.3 -29.6 Q499.3 -20.0 504.5 -14.7 Q509.9 -9.5 519.6 -9.5 Q529.2 -9.5 534.4 -14.7 Q539.7 -20.0 539.7 -29.6 L539.7 -84.2 L552.1 -84.2 L552.1 -29.6 Q552.1 -20.0 548.0 -12.9 Q544.1 -5.8 536.8 -1.9 Q529.5 1.9 519.6 1.9 Z M620.8 1.9 Q610.8 1.9 603.4 -1.8 Q596.1 -5.5 591.8 -12.0 Q587.5 -18.5 586.8 -27.2 L599.5 -27.9 Q600.3 -21.9 602.9 -17.8 Q605.7 -13.6 610.2 -11.5 Q614.7 -9.4 621.1 -9.4 Q626.7 -9.4 630.4 -10.8 Q634.4 -12.2 636.4 -14.9 Q638.5 -17.8 638.5 -21.7 Q638.5 -25.4 636.7 -28.1 Q635.1 -31.0 630.2 -33.3 Q625.3 -35.7 615.9 -38.1 Q605.8 -40.4 599.8 -43.4 Q593.9 -46.5 591.2 -50.9 Q588.6 -55.3 588.6 -61.8 Q588.6 -69.0 592.0 -74.5 Q595.6 -79.9 602.0 -83.0 Q608.5 -86.1 617.5 -86.1 Q627.1 -86.1 633.9 -82.5 Q640.6 -79.0 644.6 -72.8 Q648.6 -66.8 649.5 -58.8 L636.9 -58.1 Q636.3 -63.0 633.8 -66.8 Q631.4 -70.6 627.2 -72.7 Q623.2 -74.8 617.3 -74.8 Q609.9 -74.8 605.5 -71.3 Q601.3 -67.8 601.3 -62.3 Q601.3 -58.6 603.1 -56.1 Q604.8 -53.7 609.2 -51.8 Q613.7 -50.0 622.1 -48.0 Q632.9 -45.4 639.3 -41.7 Q645.7 -38.2 648.5 -33.3 Q651.2 -28.6 651.2 -22.5 Q651.2 -14.9 647.3 -9.5 Q643.5 -4.0 636.6 -1.1 Q629.9 1.9 620.8 1.9 Z" fill="#e4ebf2"/></svg>';
    const banner = 'data:image/svg+xml,' + encodeURIComponent(drawing);
    // Only the sign at the start of it
    const sign = 'data:image/svg+xml,' + encodeURIComponent(drawing.replace(/viewBox="[^"]*"/, 'width="224" height="224" viewBox="8 10 224 224"'));
    // For the sign-in page: proteus/login.svg
    const loginDrawing = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 346" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(80 24)"><defs><linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="120" y2="130"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="gather" gradientUnits="userSpaceOnUse" cx="128" cy="182" r="46"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".45" stop-color="#e6f0fb" stop-opacity=".22"/><stop offset="1" stop-color="#dbe8f6" stop-opacity="0"/></radialGradient><filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="11"/></filter></defs><g filter="url(#glow)" opacity=".3"><path d="M120.00 8C126.10 30 163.92 118 176.12 152L141.96 146C135.86 118 123.66 64 120.00 48Z" fill="#8895a4"/><path d="M176.12 152C161.48 160 137.08 170 120.00 214L120.00 186C126.10 164 135.86 152 141.96 146Z" fill="#5c6e83"/><path d="M120.00 48C123.66 64 135.86 118 141.96 146L120.00 140Z" fill="#a6afbb"/><path d="M120.00 140L141.96 146C135.86 152 126.10 164 120.00 186Z" fill="#8c98a7"/><path d="M120.00 8C113.90 30 76.08 118 63.88 152L98.04 146C104.14 118 116.34 64 120.00 48Z" fill="#c4cbd2"/><path d="M63.88 152C78.52 160 102.92 170 120.00 214L120.00 186C113.90 164 104.14 152 98.04 146Z" fill="#7d8b9c"/><path d="M120.00 48C116.34 64 104.14 118 98.04 146L120.00 140Z" fill="#eff1f3"/><path d="M120.00 140L98.04 146C104.14 152 113.90 164 120.00 186Z" fill="#9ba6b3"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#gather)"/><path d="M120.00 8L120.00 48M176.12 152L141.96 146L120.00 140M120.00 48C123.66 64 135.86 118 141.96 146C135.86 152 126.10 164 120.00 186M120.00 8L120.00 48M63.88 152L98.04 146L120.00 140M120.00 48C116.34 64 104.14 118 98.04 146C104.14 152 113.90 164 120.00 186M120.00 48L120.00 186L120.00 214" stroke="#fff" stroke-opacity=".34" stroke-width="1.1"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" stroke="#fff" stroke-opacity=".9" stroke-width="2.4"/></g><path d="M120.00 8C126.10 30 163.92 118 176.12 152L141.96 146C135.86 118 123.66 64 120.00 48Z" fill="#8895a4"/><path d="M176.12 152C161.48 160 137.08 170 120.00 214L120.00 186C126.10 164 135.86 152 141.96 146Z" fill="#5c6e83"/><path d="M120.00 48C123.66 64 135.86 118 141.96 146L120.00 140Z" fill="#a6afbb"/><path d="M120.00 140L141.96 146C135.86 152 126.10 164 120.00 186Z" fill="#8c98a7"/><path d="M120.00 8C113.90 30 76.08 118 63.88 152L98.04 146C104.14 118 116.34 64 120.00 48Z" fill="#c4cbd2"/><path d="M63.88 152C78.52 160 102.92 170 120.00 214L120.00 186C113.90 164 104.14 152 98.04 146Z" fill="#7d8b9c"/><path d="M120.00 48C116.34 64 104.14 118 98.04 146L120.00 140Z" fill="#eff1f3"/><path d="M120.00 140L98.04 146C104.14 152 113.90 164 120.00 186Z" fill="#9ba6b3"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#gather)"/><path d="M120.00 8L120.00 48M176.12 152L141.96 146L120.00 140M120.00 48C123.66 64 135.86 118 141.96 146C135.86 152 126.10 164 120.00 186M120.00 8L120.00 48M63.88 152L98.04 146L120.00 140M120.00 48C116.34 64 104.14 118 98.04 146C104.14 152 113.90 164 120.00 186M120.00 48L120.00 186L120.00 214" stroke="#fff" stroke-opacity=".34" stroke-width="1.1"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" stroke="#fff" stroke-opacity=".9" stroke-width="2.4"/></g><g transform="translate(36 330) scale(.508)"><path d="M11.5 0.0 L11.5 -84.2 L42.7 -84.2 Q57.0 -84.2 65.1 -77.2 Q73.2 -70.3 73.2 -58.2 Q73.2 -50.0 69.5 -44.0 Q65.8 -38.1 59.1 -34.9 Q52.3 -31.8 42.7 -31.8 L23.8 -31.8 L23.8 0.0 L11.5 0.0 Z M23.8 -43.2 L42.5 -43.2 Q51.2 -43.2 55.7 -47.0 Q60.4 -50.8 60.4 -58.2 Q60.4 -65.5 55.7 -69.1 Q51.2 -72.8 42.5 -72.8 L23.8 -72.8 L23.8 -43.2 Z M105.9 0.0 L105.9 -84.2 L139.1 -84.2 Q148.1 -84.2 154.6 -81.1 Q161.2 -78.0 164.7 -72.2 Q168.3 -66.5 168.3 -58.8 Q168.3 -53.0 165.7 -48.5 Q163.1 -44.1 158.9 -41.4 Q154.8 -38.8 150.0 -38.4 L149.3 -39.5 Q157.2 -39.5 161.6 -35.9 Q166.1 -32.4 166.7 -24.7 L169.1 0.0 L156.7 0.0 L154.6 -23.1 Q154.2 -28.2 151.1 -30.6 Q148.0 -33.1 140.9 -33.1 L118.2 -33.1 L118.2 0.0 L105.9 0.0 Z M118.2 -44.5 L139.6 -44.5 Q146.9 -44.5 151.2 -48.1 Q155.5 -51.8 155.5 -58.6 Q155.5 -65.5 151.1 -69.1 Q146.8 -72.8 138.5 -72.8 L118.2 -72.8 L118.2 -44.5 Z M238.0 1.9 Q225.8 1.9 217.0 -3.3 Q208.2 -8.7 203.5 -18.5 Q198.8 -28.3 198.8 -42.0 Q198.8 -55.6 203.5 -65.5 Q208.2 -75.4 217.0 -80.8 Q225.8 -86.1 238.0 -86.1 Q250.3 -86.1 259.0 -80.8 Q267.7 -75.4 272.5 -65.5 Q277.2 -55.6 277.2 -42.0 Q277.2 -28.3 272.5 -18.5 Q267.7 -8.7 259.0 -3.3 Q250.3 1.9 238.0 1.9 Z M238.0 -9.5 Q246.3 -9.5 252.2 -13.3 Q258.1 -17.2 261.2 -24.4 Q264.4 -31.8 264.4 -42.0 Q264.4 -52.2 261.2 -59.5 Q258.1 -66.9 252.2 -70.8 Q246.3 -74.7 238.0 -74.7 Q229.8 -74.7 223.9 -70.8 Q217.9 -66.9 214.7 -59.5 Q211.6 -52.2 211.6 -42.0 Q211.6 -31.8 214.7 -24.4 Q217.9 -17.2 223.9 -13.3 Q229.8 -9.5 238.0 -9.5 Z M330.8 0.0 L330.8 -72.8 L305.0 -72.8 L305.0 -84.2 L369.1 -84.2 L369.1 -72.8 L343.1 -72.8 L343.1 0.0 L330.8 0.0 Z M397.9 0.0 L397.9 -84.2 L452.3 -84.2 L452.3 -72.8 L410.2 -72.8 L410.2 -47.8 L450.9 -47.8 L450.9 -36.6 L410.2 -36.6 L410.2 -11.4 L453.2 -11.4 L453.2 0.0 L397.9 0.0 Z M519.6 1.9 Q509.6 1.9 502.3 -1.9 Q494.9 -5.8 490.9 -12.9 Q487.0 -20.0 487.0 -29.6 L487.0 -84.2 L499.3 -84.2 L499.3 -29.6 Q499.3 -20.0 504.5 -14.7 Q509.9 -9.5 519.6 -9.5 Q529.2 -9.5 534.4 -14.7 Q539.7 -20.0 539.7 -29.6 L539.7 -84.2 L552.1 -84.2 L552.1 -29.6 Q552.1 -20.0 548.0 -12.9 Q544.1 -5.8 536.8 -1.9 Q529.5 1.9 519.6 1.9 Z M620.8 1.9 Q610.8 1.9 603.4 -1.8 Q596.1 -5.5 591.8 -12.0 Q587.5 -18.5 586.8 -27.2 L599.5 -27.9 Q600.3 -21.9 602.9 -17.8 Q605.7 -13.6 610.2 -11.5 Q614.7 -9.4 621.1 -9.4 Q626.7 -9.4 630.4 -10.8 Q634.4 -12.2 636.4 -14.9 Q638.5 -17.8 638.5 -21.7 Q638.5 -25.4 636.7 -28.1 Q635.1 -31.0 630.2 -33.3 Q625.3 -35.7 615.9 -38.1 Q605.8 -40.4 599.8 -43.4 Q593.9 -46.5 591.2 -50.9 Q588.6 -55.3 588.6 -61.8 Q588.6 -69.0 592.0 -74.5 Q595.6 -79.9 602.0 -83.0 Q608.5 -86.1 617.5 -86.1 Q627.1 -86.1 633.9 -82.5 Q640.6 -79.0 644.6 -72.8 Q648.6 -66.8 649.5 -58.8 L636.9 -58.1 Q636.3 -63.0 633.8 -66.8 Q631.4 -70.6 627.2 -72.7 Q623.2 -74.8 617.3 -74.8 Q609.9 -74.8 605.5 -71.3 Q601.3 -67.8 601.3 -62.3 Q601.3 -58.6 603.1 -56.1 Q604.8 -53.7 609.2 -51.8 Q613.7 -50.0 622.1 -48.0 Q632.9 -45.4 639.3 -41.7 Q645.7 -38.2 648.5 -33.3 Q651.2 -28.6 651.2 -22.5 Q651.2 -14.9 647.3 -9.5 Q643.5 -4.0 636.6 -1.1 Q629.9 1.9 620.8 1.9 Z" stroke="#05070a" stroke-width="26" opacity=".62" filter="url(#glow)"/><path d="M11.5 0.0 L11.5 -84.2 L42.7 -84.2 Q57.0 -84.2 65.1 -77.2 Q73.2 -70.3 73.2 -58.2 Q73.2 -50.0 69.5 -44.0 Q65.8 -38.1 59.1 -34.9 Q52.3 -31.8 42.7 -31.8 L23.8 -31.8 L23.8 0.0 L11.5 0.0 Z M23.8 -43.2 L42.5 -43.2 Q51.2 -43.2 55.7 -47.0 Q60.4 -50.8 60.4 -58.2 Q60.4 -65.5 55.7 -69.1 Q51.2 -72.8 42.5 -72.8 L23.8 -72.8 L23.8 -43.2 Z M105.9 0.0 L105.9 -84.2 L139.1 -84.2 Q148.1 -84.2 154.6 -81.1 Q161.2 -78.0 164.7 -72.2 Q168.3 -66.5 168.3 -58.8 Q168.3 -53.0 165.7 -48.5 Q163.1 -44.1 158.9 -41.4 Q154.8 -38.8 150.0 -38.4 L149.3 -39.5 Q157.2 -39.5 161.6 -35.9 Q166.1 -32.4 166.7 -24.7 L169.1 0.0 L156.7 0.0 L154.6 -23.1 Q154.2 -28.2 151.1 -30.6 Q148.0 -33.1 140.9 -33.1 L118.2 -33.1 L118.2 0.0 L105.9 0.0 Z M118.2 -44.5 L139.6 -44.5 Q146.9 -44.5 151.2 -48.1 Q155.5 -51.8 155.5 -58.6 Q155.5 -65.5 151.1 -69.1 Q146.8 -72.8 138.5 -72.8 L118.2 -72.8 L118.2 -44.5 Z M238.0 1.9 Q225.8 1.9 217.0 -3.3 Q208.2 -8.7 203.5 -18.5 Q198.8 -28.3 198.8 -42.0 Q198.8 -55.6 203.5 -65.5 Q208.2 -75.4 217.0 -80.8 Q225.8 -86.1 238.0 -86.1 Q250.3 -86.1 259.0 -80.8 Q267.7 -75.4 272.5 -65.5 Q277.2 -55.6 277.2 -42.0 Q277.2 -28.3 272.5 -18.5 Q267.7 -8.7 259.0 -3.3 Q250.3 1.9 238.0 1.9 Z M238.0 -9.5 Q246.3 -9.5 252.2 -13.3 Q258.1 -17.2 261.2 -24.4 Q264.4 -31.8 264.4 -42.0 Q264.4 -52.2 261.2 -59.5 Q258.1 -66.9 252.2 -70.8 Q246.3 -74.7 238.0 -74.7 Q229.8 -74.7 223.9 -70.8 Q217.9 -66.9 214.7 -59.5 Q211.6 -52.2 211.6 -42.0 Q211.6 -31.8 214.7 -24.4 Q217.9 -17.2 223.9 -13.3 Q229.8 -9.5 238.0 -9.5 Z M330.8 0.0 L330.8 -72.8 L305.0 -72.8 L305.0 -84.2 L369.1 -84.2 L369.1 -72.8 L343.1 -72.8 L343.1 0.0 L330.8 0.0 Z M397.9 0.0 L397.9 -84.2 L452.3 -84.2 L452.3 -72.8 L410.2 -72.8 L410.2 -47.8 L450.9 -47.8 L450.9 -36.6 L410.2 -36.6 L410.2 -11.4 L453.2 -11.4 L453.2 0.0 L397.9 0.0 Z M519.6 1.9 Q509.6 1.9 502.3 -1.9 Q494.9 -5.8 490.9 -12.9 Q487.0 -20.0 487.0 -29.6 L487.0 -84.2 L499.3 -84.2 L499.3 -29.6 Q499.3 -20.0 504.5 -14.7 Q509.9 -9.5 519.6 -9.5 Q529.2 -9.5 534.4 -14.7 Q539.7 -20.0 539.7 -29.6 L539.7 -84.2 L552.1 -84.2 L552.1 -29.6 Q552.1 -20.0 548.0 -12.9 Q544.1 -5.8 536.8 -1.9 Q529.5 1.9 519.6 1.9 Z M620.8 1.9 Q610.8 1.9 603.4 -1.8 Q596.1 -5.5 591.8 -12.0 Q587.5 -18.5 586.8 -27.2 L599.5 -27.9 Q600.3 -21.9 602.9 -17.8 Q605.7 -13.6 610.2 -11.5 Q614.7 -9.4 621.1 -9.4 Q626.7 -9.4 630.4 -10.8 Q634.4 -12.2 636.4 -14.9 Q638.5 -17.8 638.5 -21.7 Q638.5 -25.4 636.7 -28.1 Q635.1 -31.0 630.2 -33.3 Q625.3 -35.7 615.9 -38.1 Q605.8 -40.4 599.8 -43.4 Q593.9 -46.5 591.2 -50.9 Q588.6 -55.3 588.6 -61.8 Q588.6 -69.0 592.0 -74.5 Q595.6 -79.9 602.0 -83.0 Q608.5 -86.1 617.5 -86.1 Q627.1 -86.1 633.9 -82.5 Q640.6 -79.0 644.6 -72.8 Q648.6 -66.8 649.5 -58.8 L636.9 -58.1 Q636.3 -63.0 633.8 -66.8 Q631.4 -70.6 627.2 -72.7 Q623.2 -74.8 617.3 -74.8 Q609.9 -74.8 605.5 -71.3 Q601.3 -67.8 601.3 -62.3 Q601.3 -58.6 603.1 -56.1 Q604.8 -53.7 609.2 -51.8 Q613.7 -50.0 622.1 -48.0 Q632.9 -45.4 639.3 -41.7 Q645.7 -38.2 648.5 -33.3 Q651.2 -28.6 651.2 -22.5 Q651.2 -14.9 647.3 -9.5 Q643.5 -4.0 636.6 -1.1 Q629.9 1.9 620.8 1.9 Z" fill="#eef3f8"/></g></svg>';
    const lightTick = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14"><path d="M3 7.4 5.9 10.2 11 4.4" fill="none" stroke="#e9eef4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>');

    // What lights up under the pointer
    const controls = '.raised, .fab, .btnPlay, .MuiButton-root, .smart-search-btn, .emby-input, .emby-textarea, .emby-select, .MuiFilledInput-root, .MuiOutlinedInput-root';

    const on = 'html:not([data-theme="light"])';
    const css = `
html:not([data-theme="light"]) {
    --proteus-ink: #f1f4f8;
    --proteus-soft: rgba(232, 238, 245, 0.66);
    --proteus-silver: 200 214 228;
    --proteus-glass: rgba(255, 255, 255, 0.05);
    --proteus-glass-strong: rgba(255, 255, 255, 0.09);
    --proteus-solid: rgba(16, 19, 23, 0.97);
    --proteus-veil: rgba(16, 19, 24, 0.8);
    /* The edge of every piece is one thin line. They are shadows, which cost nothing to keep. */
    --proteus-line: inset 0 0 0 1px rgba(255, 255, 255, 0.075);
    --proteus-rim: inset 0 0 0 1px rgba(255, 255, 255, 0.1);
    --proteus-well: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
    --proteus-drop: 0 16px 44px rgba(0, 0, 0, 0.48);
    --proteus-panel: 12px;
    --proteus-item: 7px;
    --proteus-field: 8px;
    --proteus-metal: #e9eef3;
    --proteus-pane: rgba(255, 255, 255, 0.06);
    --proteus-ring: 0 0 0 3px rgba(200, 214, 228, 0.14);
    --proteus-back: #0b0d10;
    --proteus-ease: cubic-bezier(0.2, 0, 0, 1);

    /* Jellyfin's own colours */
    --jf-palette-primary-main: #c8d6e4 !important;
    --jf-palette-primary-mainChannel: 200 214 228 !important;
    --jf-palette-primary-light: #e4ebf2 !important;
    --jf-palette-primary-dark: #a9bacb !important;
    --jf-palette-primary-contrastText: rgba(0, 0, 0, 0.87) !important;
    --jf-palette-secondary-main: #dfe8f1 !important;
    --jf-palette-secondary-mainChannel: 223 232 241 !important;
    --jf-palette-secondary-contrastText: rgba(0, 0, 0, 0.87) !important;
    --jf-palette-background-default: #0b0d10 !important;
    --jf-palette-background-paper: #14181d !important;

    /* Colours and corners of the Scyfin server theme, for servers that use it */
    --primary-r: 200 !important;
    --primary-g: 214 !important;
    --primary-b: 228 !important;
    --secondary-accent-color: rgba(200, 214, 228, 0.14) !important;
    --primary-background-color: #0b0d10 !important;
    --secondary-background-color: rgba(255, 255, 255, 0.04) !important;
    --primary-background-transparent: rgba(26, 31, 37, 0.55) !important;
    --secondary-background-transparent: rgba(9, 11, 14, 0.62) !important;
    --tertiary-background-transparent: rgba(20, 24, 29, 0.88) !important;
    --rounded-cards: 8px !important;
    --jf-card-borderRadius: 8px;
}

/* Type: Geist, which comes with Proteus. The rest are Jellyfin's own fonts for other scripts. Each of those is in
   200 parts. To look into all five for a single sign took half a second, and the bar of a library has one that the
   first two don't know. The font of the system knows it, so it comes before them. */
html, html body, html :is(.MuiTypography-root, .MuiButtonBase-root, .MuiInputBase-root, .MuiInputBase-input, .MuiFormLabel-root, .MuiFormHelperText-root, .MuiTableCell-root, .MuiChip-root, .MuiTooltip-tooltip, .MuiAlert-root) {
    font-family: Geist, "Noto Sans", sans-serif, "Noto Sans HK", "Noto Sans JP", "Noto Sans KR", "Noto Sans SC", "Noto Sans TC", sans-serif;
}
html[lang|="ja"], html[lang|="ja"] body {
    font-family: Geist, "Noto Sans", sans-serif, "Noto Sans JP", "Noto Sans HK", "Noto Sans KR", "Noto Sans SC", "Noto Sans TC", sans-serif;
}
html[lang|="ko"], html[lang|="ko"] body {
    font-family: Geist, "Noto Sans", sans-serif, "Noto Sans KR", "Noto Sans HK", "Noto Sans JP", "Noto Sans SC", "Noto Sans TC", sans-serif;
}
html[lang="zh-CN"], html[lang="zh-CN"] body {
    font-family: Geist, "Noto Sans", sans-serif, "Noto Sans SC", "Noto Sans HK", "Noto Sans JP", "Noto Sans KR", "Noto Sans TC", sans-serif;
}
html[lang="zh-TW"], html[lang="zh-TW"] body {
    font-family: Geist, "Noto Sans", sans-serif, "Noto Sans TC", "Noto Sans HK", "Noto Sans JP", "Noto Sans KR", "Noto Sans SC", sans-serif;
}
html :is(h1, h2, h3) {
    letter-spacing: -0.014em;
}
html:not([data-theme="light"]) :is(h1, h2, h3, .sectionTitle, .sectionTitle-cards, .cardText-first, .listItemBodyText) {
    color: var(--proteus-ink);
}
html :is(.osdTimeText, .osdPositionText, .osdDurationText, .nowPlayingBarCurrentTime, .headerClock) {
    font-variant-numeric: tabular-nums;
}

/* Background: plain, with a little light from above. It is a still picture, so it costs nothing while you scroll. */
/* Without a variable. Otherwise, the browser looks at every element again when a film makes the page transparent. */
html:where(:not([data-theme="light"])) {
    background-color: #0b0d10 !important;
}
html:not([data-theme="light"]):not(.transparentDocument) .backgroundContainer:not(.withBackdrop):not(.backgroundContainer-transparent) {
    background: var(--proteus-back) !important;
}
html:not([data-theme="light"]):not(.transparentDocument) .backgroundContainer:not(.backgroundContainer-transparent)::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(90vw 46vh at 50% -14vh, rgba(190, 212, 236, 0.075), transparent 72%);
}
/* Jellyfin lays a dark sheet as large as the window over the picture behind the page, and both are
   put together again for every step of scrolling. As a part of the picture, the sheet and the
   light on it are only drawn once. */
html:not([data-theme="light"]):not(.transparentDocument) .backgroundContainer.withBackdrop:not(.backgroundContainer-transparent) {
    display: none;
}
html:not([data-theme="light"]):not(.transparentDocument) .backdropContainer:not(:empty)::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    background: rgba(10, 12, 15, 0.87);
}
html.proteusLogin:not([data-theme="light"]) .backgroundContainer::after {
    display: none;
}

/* Logo */
html:not([data-theme="light"]) .pageTitleWithDefaultLogo,
html:not([data-theme="light"]) .splashLogo {
    background-image: url("${banner}") !important;
}

html:not([data-theme="light"]) img[src*="icon-transparent"] {
    content: url("${sign}");
}
/* In the bar it is cut glass, see proteusGlass.js */
.proteusGlass {
    position: relative;     /* or its light would fill the whole page */
}
html:not([data-theme="light"]) .MuiButton-startIcon:has(> .proteusGlass) {
    position: relative;
    margin-right: 6px;
}
html:not([data-theme="light"]) .proteusGlass ~ img, html:not([data-theme="light"]) img:has(~ .proteusGlass) {
    opacity: 0;
}
.MuiButton-startIcon > .proteusGlass {
    position: absolute;
    inset: 50% auto auto 50%;
    width: 34px;
    height: 34px;
    translate: -50% -50%;
}

/* Sign-in page */
.proteusLogo {
    position: relative;
    height: clamp(90px, 19vh, 170px);
    aspect-ratio: 400 / 346;
    margin: -16px auto 0;
}
.proteusLogo img {
    display: block;
    width: 100%;
    height: 100%;
}
html:not([data-theme="light"]) #loginPage > .proteusCard {
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.028);
    box-shadow: var(--proteus-line);
}
html:not([data-theme="light"]) #loginPage .btnForgotPassword.btnForgotPassword {
    background: none;
    margin-inline-start: calc(100% - 150px) !important;   /* (a theme of the server lets it stick out) */
    box-shadow: none;
}
/* In front of the light */
:where(.proteusCard) > :not(.proteusLogo) {
    position: relative;
    z-index: 1;
}

.proteusTop {
    position: absolute;
    top: 0;
    left: 0;
    width: 1px;
    height: 2px;
    pointer-events: none;
}
.proteusWarm {
    position: fixed;
    border-radius: 99px;
    opacity: 0.008;
    pointer-events: none;
}
.proteusLens {
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
}

/* Bars, menus and dialogs */
${on} .MuiAppBar-root:not(.osdHeader):has(> .MuiToolbar-root) {
    background: none !important;
    box-shadow: none !important;
}
${on}.layout-desktop .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root {
    margin: 8px 24px 0;
    padding-inline: 12px !important;
    border-radius: var(--proteus-panel);
    background: rgba(17, 21, 26, 0.6);
    backdrop-filter: none;
    box-shadow: var(--proteus-line);
    color: var(--proteus-ink);
}
/* As long as the page is at its top, nothing lies behind the bar. Leaving the effect out until
   then makes long pages appear about 0.2 seconds sooner. */
${on}.layout-desktop .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root[data-proteus-over] {
    backdrop-filter: var(--proteus-bend, blur(var(--blur, 10px))) saturate(1.25);
}
${on} .MuiAppBar-root :is(.MuiButton-root, .MuiIconButton-root) {
    border-radius: var(--proteus-field);
    color: var(--proteus-ink);
}
${on} .MuiAppBar-root .MuiButton-root {
    font-weight: 500;
}
${on} .MuiAppBar-root :is(.MuiButton-root, .MuiIconButton-root, .headerButton):hover {
    background: var(--proteus-glass-strong) !important;
    color: #fff !important;
}
${on} .MuiAppBar-root .MuiAvatar-root {
    width: 30px;
    height: 30px;
}
${on} .MuiAppBar-root .MuiAvatar-root:not(:has(img)) {
    background: rgba(255, 255, 255, 0.08);
    box-shadow: var(--proteus-rim);
    color: var(--proteus-ink);
}
${on} .MuiAppBar-root .MuiAvatar-root > svg {
    width: 20px;
    height: 20px;
}
${on} :is(.MuiMenu-paper, .MuiPopover-paper, .MuiDialog-paper, .MuiAutocomplete-paper) {
    background: var(--proteus-veil) !important;
    backdrop-filter: blur(20px) saturate(1.2);
    border-radius: var(--proteus-panel) !important;
    box-shadow: var(--proteus-rim), var(--proteus-drop) !important;
}
${on} .MuiDrawer-paper {
    background: var(--proteus-solid) !important;
    box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.08);
}
${on} .MuiMenuItem-root {
    margin-inline: 6px;
    border-radius: var(--proteus-item);
}
${on} :is(.headerTabs, .skinHeader .headerRight, .mainDetailButtons) {
    box-shadow: var(--proteus-line);
}
/* What a remote control has selected: bright glass with a clear line, and the text stays white */
${on} .emby-button.show-focus:focus:not(.card):not(.btnPlay):not(.raised) {
    color: #fff !important;
    background: rgba(255, 255, 255, 0.13) !important;
    border-radius: var(--proteus-item) !important;
    box-shadow: inset 0 0 0 2px rgba(236, 242, 248, 0.85) !important;
}
${on} .emby-button.show-focus:focus:not(.btnPlay):not(.raised) :is(.listItemBodyText, .sectionTitle, .material-icons) {
    color: #fff;
}
${on} .sectionTitleTextButton.emby-button.show-focus:focus {
    background: none !important;
    box-shadow: none !important;
    outline: 2px solid rgba(236, 242, 248, 0.85);
    outline-offset: 5px;
}
${on}.layout-tv :is(.headerTabs, .headerTabs .emby-tabs-slider, .skinHeader .headerRight) {
    border-radius: var(--proteus-panel) !important;
}
${on} .layout-desktop .mainDrawer,
${on}.layout-desktop .mainDrawer {
    box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.07);
}
${on} .mainDrawer.drawer-open,
${on}.layout-mobile .mainDrawer {
    background: var(--proteus-solid) !important;
}
${on} .navMenuOption-selected {
    background: var(--proteus-glass-strong) !important;
    color: #fff !important;
}
${on} .dialog:not(.dialog-fullscreen):not(.dialog-fullscreen-lowres) {
    background: var(--proteus-veil) !important;
    backdrop-filter: blur(20px) saturate(1.2);
    border-radius: var(--proteus-panel) !important;
    box-shadow: var(--proteus-rim), var(--proteus-drop) !important;
}
${on} .dialog :is(.formDialogHeader, .formDialogFooter):not(.formDialogHeader-clear):not(.formDialogFooter-clear) {
    background: none;
    box-shadow: 0 1px 0 rgba(255, 255, 255, 0.06);
}
${on} .dialog .formDialogFooter:not(.formDialogFooter-clear) {
    box-shadow: 0 -1px 0 rgba(255, 255, 255, 0.06);
}
/* The next episode, and the button that skips an intro. The film is behind the page, so nothing here can blur it. */
${on} .upNextContainer.upNextContainer {
    width: 25em;
    max-width: calc(100vw - 6em);
    box-sizing: border-box;
    padding: 1.15em 1.35em 1.25em;
    border: 1px solid rgba(255, 255, 255, 0.13);
    border-radius: 12px;
    background: rgba(13, 16, 21, 0.86);
    color: #eef1f5;
}
${on} .upNextContainer .upNextDialog-nextVideoText { margin: 0 !important; font-size: 0.86em; font-weight: 400; color: rgba(226, 232, 240, 0.66); }
${on} .upNextContainer .upNextDialog-countdownText { font-weight: 500; color: #fff; font-variant-numeric: tabular-nums; }
${on} .upNextContainer .upNextDialog-title { width: auto; margin: 0.3em 0 0.35em !important; font-size: 1.16em; font-weight: 500; }
${on} .upNextContainer .upNextDialog-mediainfo { font-size: 0.86em; color: rgba(226, 232, 240, 0.66); }
${on} .upNextContainer .upNextDialog-buttons { width: auto; margin-top: 1.05em !important; gap: 8px; justify-content: flex-end; }
${on} .upNextContainer .upNextDialog-button { margin: 0 !important; padding: 0.55em 1.25em; font-size: 0.93em; }
${on} .upNextContainer .btnStartNow { order: 1; }
${on} .skip-button.skip-button {
    font-weight: 400;
    padding: 0.6em 1.25em;
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 99px;
    background: rgba(13, 16, 21, 0.82);
    color: #eef1f5;
}
${on} .skip-button.skip-button:is(:hover, :focus-visible) { border-color: rgba(255, 255, 255, 0.42); background: rgba(30, 35, 43, 0.9); color: #fff; }
${on} .actionSheet .actionSheetScroller {
    padding: 6px;
}
${on} .actionSheetMenuItem {
    border-radius: var(--proteus-item);
}
${on} .actionSheet .actionSheetTitle {
    margin: 0 !important;
    padding: 14px 18px 6px !important;
    font-size: 15px !important;
    font-weight: 600;
}
${on} .actionSheetMenuItem:hover,
${on} .MuiMenuItem-root:hover {
    background: var(--proteus-glass-strong) !important;
}
${on} .toastVisible {
    border-radius: var(--proteus-field);
    background: var(--proteus-solid) !important;
    box-shadow: var(--proteus-rim), var(--proteus-drop);
}
${on} .appfooter:has(.nowPlayingBar:not(.hide)) {
    box-shadow: var(--proteus-line), 0 8px 28px rgba(0, 0, 0, 0.4);
}
${on} :is(.detailSectionContent, .trackSelections, .detailsGroupItem) {
    box-shadow: var(--proteus-line);
}

/* Settings: each group is one panel */
${on} .userPreferencesPage form > .MuiStack-root > .MuiStack-root:has(> h2),
${on} .userPreferencesPage .settingsContainer .verticalSection:not(.verticalSection .verticalSection):not(:empty),
${on} .userPreferencesPage .verticalSection:has(> .listItem-border) {
    margin-bottom: 16px;
    padding: 18px 22px 12px !important;
    border-radius: var(--proteus-panel);
    background: rgba(255, 255, 255, 0.028);
    box-shadow: var(--proteus-line);
}
${on} .userPreferencesPage .verticalSection:has(> .listItem-border) {
    padding: 12px 10px 10px !important;
}
${on} .userPreferencesPage .verticalSection:has(> .listItem-border) > .sectionTitle {
    margin: 6px 12px 8px;
}
${on} .listItem-border {
    border: 0 !important;
    border-radius: var(--proteus-item);
}
${on} .listItem-border:hover {
    background: var(--proteus-glass);
}
${on} .listItem-border > .listItem:hover { background: none; transform: none !important; }
${on} .userPreferencesPage .settingsContainer {
    margin-top: 24px;
}
${on} .jtLockNote {
    border: 0;
    border-radius: var(--proteus-field);
    background: var(--proteus-glass);
    box-shadow: var(--proteus-line);
}
${on} :is(.sectionTitle, .userPreferencesPage h2) {
    font-weight: 600;
    letter-spacing: -0.014em;
}

/* A little light under the pointer. It spreads from where the pointer came in. */
${on} :is(${controls}) {
    --proteus-spot: radial-gradient(var(--proteus-glow) circle at var(--proteus-x, -300px) var(--proteus-y, 50%), rgba(255, 255, 255, 0.09), transparent);
}
${on} :is(${controls}):hover {
    --proteus-glow: 130px;
}

/* Buttons */
${on} :is(.raised, .fab, .MuiButton-contained):not(.button-submit):not(.button-delete):not(.btnPlay):not(.MuiButton-containedPrimary) {
    background: var(--proteus-spot), var(--proteus-pane);
    box-shadow: var(--proteus-line);
    color: var(--proteus-ink);
}
${on} :is(.raised, .MuiButton-contained, .MuiButton-outlined, .MuiButton-text) {
    border-radius: var(--proteus-field) !important;
    font-weight: 500;
    text-transform: none;
    letter-spacing: 0;
}
${on} .MuiButton-outlined {
    border-color: transparent !important;
    background: var(--proteus-spot), var(--proteus-pane);
    box-shadow: var(--proteus-line);
}
${on} :is(.button-submit, .mainDetailButtons .btnPlay, .MuiButton-containedPrimary, .MuiButtonGroup-contained .MuiButton-contained, .smart-search-btn.active) {
    background: var(--proteus-metal) !important;
    box-shadow: none !important;
    color: #11151a !important;
}
${on} :is(.button-submit, .mainDetailButtons .btnPlay, .MuiButton-containedPrimary, .MuiButtonGroup-contained .MuiButton-contained, .smart-search-btn.active):hover {
    background: #fff !important;
}
${on} :is(.raised, .fab, .btnPlay, .MuiButton-root, .smart-search-btn, .paper-icon-button-light):active {
    opacity: 0.8;
}
${on} .smart-search-btn {
    padding: 0.5em 1em !important;
    border-radius: var(--proteus-field) !important;
}
${on} .smart-search-btn:not(.active) {
    background: var(--proteus-spot), var(--proteus-pane) !important;
    box-shadow: var(--proteus-line);
    color: var(--proteus-ink) !important;
}
${on} :is(.raised, .fab, .btnPlay, .smart-search-btn, .MuiButton-root) {
    transition: --proteus-glow 0.4s var(--proteus-ease), opacity 0.12s ease, background-color 0.14s ease, color 0.14s ease;
}
${on} :is(.paper-icon-button-light, .listItem-border, .actionSheetMenuItem) {
    transition: opacity 0.12s ease, background-color 0.14s ease, color 0.14s ease;
}
/* (for whatever has no frame of its own: the one of the browser is orange or blue. It gives way to every other rule.) */
:where(${on}) :where(:focus-visible) { outline: 1.5px solid rgba(214, 226, 238, 0.8); outline-offset: 2px; }
${on} :is(.emby-button, .paper-icon-button-light, .MuiButtonBase-root):focus-visible {
    outline: 1.5px solid rgba(214, 226, 238, 0.8);
    outline-offset: 2px;
}
/* The button with the keyboard focus has the line above. The web app lets a circle grow and shrink in it as well, for as
   long as it has the focus, which takes a third of a processor core. */
${on} .MuiTouchRipple-ripplePulsate { display: none; }

/* Fields */
${on} :is(.emby-input, .emby-textarea, .emby-select) {
    min-height: 40px;
    padding: 0.5em 0.9em !important;
    border: 0 !important;
    border-radius: var(--proteus-field) !important;
    background: var(--proteus-spot), rgba(255, 255, 255, 0.035) !important;
    box-shadow: var(--proteus-well) !important;
    color: var(--proteus-ink);
    outline: none !important;
    transition: --proteus-glow 0.4s var(--proteus-ease), box-shadow 0.16s ease;
}
${on} :is(.emby-input, .emby-textarea, .emby-select):focus,
${on} :is(.MuiFilledInput-root, .MuiOutlinedInput-root).Mui-focused {
    box-shadow: inset 0 0 0 1px rgba(214, 226, 238, 0.7), var(--proteus-ring) !important;
}
${on} :is(.emby-input, .emby-textarea)::placeholder {
    color: rgba(228, 235, 242, 0.42);
}
${on} :is(.inputLabel, .selectLabel, .textareaLabel) {
    margin: 0 0 0.45em 0.1em;
    color: var(--proteus-soft) !important;
    font-size: 0.92em;
}
${on} :is(.inputContainer, .selectContainer, .textareaContainer) > .fieldDescription {
    padding-left: 0.1em;
}
${on} .selectArrowContainer {
    right: 0.7em;
    opacity: 0.7;
}
${on} :is(.MuiFilledInput-root, .MuiOutlinedInput-root) {
    border-radius: var(--proteus-field) !important;
    background: var(--proteus-spot), rgba(255, 255, 255, 0.035) !important;
    box-shadow: var(--proteus-well);
    transition: --proteus-glow 0.4s var(--proteus-ease), box-shadow 0.16s ease;
}
${on} .MuiFilledInput-root::before,
${on} .MuiFilledInput-root::after,
${on} .MuiOutlinedInput-notchedOutline {
    display: none;
}
${on} .MuiFilledInput-root:not(.MuiInputBase-multiline) > .MuiFilledInput-input {
    padding-inline: 14px;
    border-radius: var(--proteus-field);
    background: none !important;
}
${on} .MuiFilledInput-multiline {
    padding-inline: 14px;
}
${on} .MuiInputLabel-filled {
    margin-left: 2px;
}
${on} .MuiSelect-icon {
    right: 10px;
}
${on} .MuiFormHelperText-root {
    margin-inline: 14px;
}

/* Lists of choices, see proteusLists.js */
.proteusList {
    position: fixed;
    z-index: 1000000;
    box-sizing: border-box;
    padding: 5px;
    border-radius: var(--proteus-panel);
    background: var(--proteus-veil);
    backdrop-filter: blur(20px) saturate(1.2);
    box-shadow: var(--proteus-rim), var(--proteus-drop);
    color: #e2e9f0;
    overflow-y: auto;
    overscroll-behavior: contain;
    user-select: none;
    animation: proteusListIn 0.14s var(--proteus-ease);
}
.proteusList.leaving {
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.1s ease;
}
@keyframes proteusListIn {
    from { opacity: 0; translate: 0 -4px; }
}
.proteusListRow {
    position: relative;
    padding: 0.55em 2.2em 0.55em 0.75em;
    border-radius: var(--proteus-item);
    cursor: pointer;
}
[dir="rtl"] > .proteusListRow {
    padding: 0.55em 0.75em 0.55em 2.2em;
}
.proteusListRow.marked {
    background: var(--proteus-glass-strong);
    color: #fff;
}
.proteusListRow[aria-disabled] {
    opacity: 0.4;
    cursor: default;
}
.proteusListRow[aria-selected="true"] {
    font-weight: 500;
    color: #fff;
}
.proteusListRow[aria-selected="true"]::before {
    content: "";
    position: absolute;
    inset-inline-end: 0.7em;
    top: calc(50% - 0.5em);
    width: 1em;
    height: 1em;
    background: url("${lightTick}") center / contain no-repeat;
}
.proteusListTitle {
    padding: 0.8em 0.75em 0.3em;
    color: rgba(228, 235, 242, 0.55);
    font-size: 0.85em;
    font-weight: 500;
}

/* Check boxes */
${on} .checkboxOutline {
    border: 0 !important;
    border-radius: 5px !important;
    background: rgba(255, 255, 255, 0.04) !important;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.22);
}
${on} .emby-checkbox:checked ~ .checkboxOutline {
    background: var(--proteus-metal) !important;
    box-shadow: none;
}
${on} .emby-checkbox:focus-visible ~ .checkboxOutline {
    outline: 1.5px solid rgba(214, 226, 238, 0.8);
    outline-offset: 2px;
}
${on} .checkboxIcon-checked {
    color: #11151a !important;
}
/* In settings, and in Client Settings and add-ons, they are switches */
${on} .dialog input[type="checkbox"]:not(.emby-checkbox) {
    appearance: none;
    flex: none;
    position: relative;
    width: 36px;
    height: 20px;
    margin: 0 12px 0 0;
    border-radius: 10px;
    vertical-align: -5px;
    background: rgba(255, 255, 255, 0.06);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16);
    cursor: pointer;
    transition: background-color 0.16s ease;
}
${on} .userPreferencesPage .emby-checkbox-label {
    padding-left: 50px;
}
${on} .userPreferencesPage .checkboxOutline {
    top: 50%;
    width: 36px;
    height: 20px;
    margin-top: -10px;
    border-radius: 10px !important;
    overflow: visible;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16);
    transition: background-color 0.16s ease;
}
${on} .userPreferencesPage .checkboxOutline > .checkboxIcon {
    display: none !important;
}
${on} .userPreferencesPage .checkboxOutline::after,
${on} .dialog input[type="checkbox"]:not(.emby-checkbox)::after,
${on} .userPreferencesPage .MuiCheckbox-root::after {
    content: "";
    position: absolute;
    left: 3px;
    top: 3px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: rgba(232, 238, 245, 0.72);
    transition: translate 0.18s var(--proteus-ease), background-color 0.16s ease;
}
${on} .userPreferencesPage .emby-checkbox:checked ~ .checkboxOutline,
${on} .dialog input[type="checkbox"]:not(.emby-checkbox):checked,
${on} .userPreferencesPage .MuiCheckbox-root.Mui-checked::before {
    background: #dbe4ed !important;
    box-shadow: none;
}
${on} .userPreferencesPage .emby-checkbox:checked ~ .checkboxOutline::after,
${on} .dialog input[type="checkbox"]:not(.emby-checkbox):checked::after,
${on} .userPreferencesPage .MuiCheckbox-root.Mui-checked::after {
    translate: 16px;
    background: #14181d;
}
${on} .userPreferencesPage .MuiCheckbox-root {
    width: 36px;
    height: 20px;
    margin: 8px 14px 8px 11px;
    padding: 0;
    border-radius: 10px;
}
${on} .userPreferencesPage .MuiCheckbox-root::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.06);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16);
}
${on} .userPreferencesPage .MuiCheckbox-root > svg {
    display: none;
}

/* Switches and chips of the KefinTweaks add-on. It writes its blue into each of them. */
${on} :is(.section-toggle-switch, .kefin-toggle-switch) {
    background: rgba(255, 255, 255, 0.08) !important;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
}
${on} :is(.section-toggle-switch, .kefin-toggle-switch):is([data-enabled="true"], [aria-pressed="true"]) {
    background: #9fb2c5 !important;
}
${on} .kefin-chip {
    border-color: transparent !important;
    border-radius: 6px !important;
    background: var(--proteus-glass) !important;
    box-shadow: var(--proteus-line);
    color: var(--proteus-soft) !important;
}
${on} .kefin-chip:is(.hsae-active, .active, [aria-pressed="true"]) {
    background: rgba(214, 226, 238, 0.2) !important;
    color: #fff !important;
}
${on} .kefin-toggle-card {
    border-color: transparent !important;
    border-radius: var(--proteus-item);
    box-shadow: var(--proteus-line);
}
${on} .homeScreenSettingsContainer .paperList {
    border-radius: var(--proteus-item);
    background: rgba(255, 255, 255, 0.028);
    box-shadow: var(--proteus-line);
}

/* Sliders: a thin line, and a knob that never changes its shape */
${on} .mdl-slider-background-flex.mdl-slider-background-flex.mdl-slider-background-flex:not(.layout-mobile .nowPlayingBar .mdl-slider-background-flex) {
    height: 3px !important;
    margin-top: -1.5px !important;
    border-radius: 2px !important;
    background: rgba(255, 255, 255, 0.2) !important;
    overflow: hidden;
}
${on} .mdl-slider-background-lower {
    border-radius: 0 !important;
    background: var(--proteus-metal) !important;
}
${on} .mdl-slider-background-upper {
    border-radius: 0 !important;
    background: rgba(255, 255, 255, 0.16) !important;
    transform: none !important;
}
${on} .mdl-slider.mdl-slider.mdl-slider::-webkit-slider-thumb {
    width: 12px !important;
    height: 12px !important;
    border: 0 !important;
    border-radius: 50% !important;
    background: #fff !important;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45) !important;
    transform: none !important;
    transition: opacity 0.14s ease;
}

/* Pictures: a thin edge of light. It gets brighter near the pointer. */
${on} .cardScalable {
    position: relative;
}
/* Only as large as the row has room for: more was cut off at the top */
${on} body:not(.is-scrolling) .card-hoverable.card-hoverable:hover { transform: none !important; }
${on} body:not(.is-scrolling) .card-hoverable.card-hoverable[data-proteus-rest]:hover { transform: scale(1.03) !important; }
${on} .cardBox:not(.visualCardBox) > .cardScalable::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    border-radius: var(--rounded-cards, var(--jf-card-borderRadius, 8px));
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.09);
    pointer-events: none;
}
@media (hover: hover) and (pointer: fine) {
    ${on} .cardBox:not(.visualCardBox):hover > .cardScalable::before {
        padding: 1px;
        box-shadow: none;
        background: radial-gradient(170px circle at var(--proteus-x, 50%) var(--proteus-y, 0%), rgba(255, 255, 255, 0.85), rgba(255, 255, 255, 0.18) 72%);
        mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
    }
}

/* The logos of film companies stand for themselves, without a frame. They light up as a whole. */
${on} [data-card-format="Logo"] .cardBox > .cardScalable.cardScalable::before {
    display: none;
}
${on} [data-card-format="Logo"] .cardImageContainer {
    opacity: 0.82;
    transition: opacity 0.2s ease;
}
${on} [data-card-format="Logo"] .card:is(:hover, :focus-within) .cardImageContainer {
    opacity: 1;
}

/* Labels on the pictures: small, so that they don't compete with the poster */
${on} .quality-overlay-container.quality-overlay-container {
    gap: 3px !important;
}
${on} .quality-overlay-container .quality-overlay-label.quality-overlay-label {
    padding: 1px 5px !important;
    border: 0 !important;
    border-radius: 4px !important;
    background: rgba(10, 12, 15, 0.66) !important;
    box-shadow: none !important;
    color: rgba(241, 244, 248, 0.92) !important;
    font-size: 10.5px !important;
    font-weight: 500 !important;
    font-variant: normal !important;
    letter-spacing: 0.01em !important;
    line-height: 1.5 !important;
    text-shadow: none !important;
}
${on} :is(.countIndicator, .playedIndicator) {
    background: var(--proteus-metal) !important;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.2) !important;
    color: #11151a !important;
}
/* While a picture loads */
${on} .cardScalable,
${on} .defaultCardBackground {
    background-color: rgba(255, 255, 255, 0.035) !important;
}
/* How far a film was watched: one thin line at the lower edge */
${on} .itemProgressBar.itemProgressBar.itemProgressBar.itemProgressBar {
    backdrop-filter: none !important;
}
${on} .innerCardFooter.innerCardFooter.innerCardFooter:has(> .itemProgressBar) {
    padding: 0 !important;
    background: none !important;
    box-shadow: none !important;
    backdrop-filter: none !important;
}
${on} .cardImageContainer .itemProgressBar.itemProgressBar.itemProgressBar.itemProgressBar {
    width: auto !important;
    height: 3px !important;
    margin: 0 10px 9px !important;
    border-radius: 2px !important;
    background: rgba(255, 255, 255, 0.28) !important;
    overflow: hidden;
}
${on} .itemLinearProgress .MuiLinearProgress-bar,
${on} .cardImageContainer .itemProgressBarForeground {
    border-radius: 0 !important;
    background: var(--proteus-metal) !important;
}

/* Home and Discover, from the KefinTweaks add-on: two words above the first row instead of two
   circles over the pictures. The button lies over its word, so everything works as before. */
${on}.layout-desktop #kefin-home-category-rail .kefin-home-category-rail.kefin-home-category-rail {
    position: absolute !important;
    inset: 70px auto auto 3.3% !important;
    display: flex !important;
    flex-direction: row !important;
    gap: 22px !important;
    width: auto !important;
    height: auto !important;
    padding: 0 !important;
    background: none !important;
    box-shadow: none !important;
    backdrop-filter: none !important;
    opacity: 1 !important;
    transform: none !important;
}
${on}.layout-desktop:has(#kefin-home-category-rail:not(.hide)) .homePage .homeSectionsContainer {
    padding-top: 20px;
}
${on}.layout-desktop .kefin-home-category-item.kefin-home-category-item {
    position: relative;
    display: block !important;
    width: auto !important;
    height: auto !important;
    padding: 0 !important;
}
${on}.layout-desktop .kefin-home-category-item .kefin-home-category-btn-label.kefin-home-category-btn-label {
    position: static !important;
    display: block !important;
    padding: 5px 0 6px !important;
    background: none !important;
    box-shadow: inset 0 -1.5px 0 transparent;
    color: var(--proteus-soft) !important;
    font-size: 14px !important;
    font-weight: 500 !important;
    opacity: 1 !important;
    transform: none !important;
    transition: color 0.14s ease, box-shadow 0.14s ease;
}
${on}.layout-desktop .kefin-home-category-item:hover .kefin-home-category-btn-label.kefin-home-category-btn-label {
    color: #fff !important;
}
${on}.layout-desktop .kefin-home-category-item.is-active .kefin-home-category-btn-label.kefin-home-category-btn-label {
    color: #fff !important;
    box-shadow: inset 0 -1.5px 0 #dbe4ed;
}
${on}.layout-desktop .kefin-home-category-item .kefin-home-category-btn.kefin-home-category-btn {
    position: absolute !important;
    inset: -4px -8px !important;
    width: auto !important;
    height: auto !important;
    margin: 0 !important;
    border-radius: var(--proteus-item) !important;
    background: none !important;
    box-shadow: none !important;
    opacity: 1 !important;
}
${on}.layout-desktop .kefin-home-category-btn > .material-icons {
    display: none !important;
}

/* Scroll bars. The dark theme of Jellyfin gives every element thick grey ones; this is as weak as
   that rule, so whatever hides its bar still does. */
:where(html:not([data-theme="light"])), :where(html:not([data-theme="light"])) * {
    scrollbar-color: auto;
    scrollbar-width: auto;
}
${on} ::-webkit-scrollbar {
    width: 10px;
    height: 10px;
    background: transparent;
}
/* The one of the page has the page behind it, and not whatever the browser has below that */
${on} body::-webkit-scrollbar, ${on} body::-webkit-scrollbar-track, ${on} body::-webkit-scrollbar-track-piece { background: var(--proteus-back) !important; box-shadow: none !important; }
${on} ::-webkit-scrollbar-track,
${on} ::-webkit-scrollbar-track-piece,
${on} ::-webkit-scrollbar-corner {
    background: transparent;
}
${on} ::-webkit-scrollbar-button {
    display: none;
}
${on} ::-webkit-scrollbar-thumb {
    border: 3.5px solid transparent;
    border-radius: 99px;
    background: rgba(255, 255, 255, 0.2) content-box;
}
${on} ::-webkit-scrollbar-thumb:hover {
    background-color: rgba(255, 255, 255, 0.36);
}

/* Player. The film is what matters, so there is no box around the controls: a thin line, small
   icons, and only as much shade as they need to be seen. */
${on}.layout-desktop .videoOsdBottom.videoOsdBottom {
    padding: 120px 44px 22px !important;
    background: linear-gradient(0deg, rgba(5, 6, 8, 0.82), rgba(5, 6, 8, 0.5) 34%, rgba(5, 6, 8, 0)) !important;
}
${on}.layout-desktop .videoOsdBottom .osdControls {
    max-width: none;
    padding: 0 !important;
}
${on}.layout-desktop .videoOsdBottom .buttons {
    gap: 2px;
    padding: 8px 0 0 !important;
    margin-inline: -8px;
}
${on}.layout-desktop .videoOsdBottom .buttons > div:first-child {
    display: flex;
    gap: 2px;
}
${on}.layout-desktop .videoOsdBottom .paper-icon-button-light {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    margin: 0;
    padding: 0;
    border-radius: var(--proteus-field);
    color: rgba(241, 244, 248, 0.88);
}
${on}.layout-desktop .videoOsdBottom .paper-icon-button-light.hide:not(.btnAudio) {
    display: none;
}
${on}.layout-desktop .videoOsdBottom .paper-icon-button-light > :is(.material-icons, svg) {
    width: 22px;
    height: 22px;
    font-size: 22px !important;
}
${on}.layout-desktop .videoOsdBottom .paper-icon-button-light:hover {
    background: rgba(255, 255, 255, 0.1) !important;
    color: #fff !important;
}
${on}.layout-desktop .videoOsdBottom .btnPause > .material-icons {
    width: 26px;
    height: 26px;
    font-size: 26px !important;
}
/* Liked: a full heart that lands softly */
${on} .videoOsdBottom .btnUserRating .ratingbutton-icon-withrating {
    color: #fff !important;
    animation: proteusLiked 0.24s var(--proteus-ease);
}
@keyframes proteusLiked {
    from { scale: 0.7; opacity: 0.3; }
}
/* The timeline. Its knob comes with the pointer, and nothing on the line takes the pointer away. */
${on} :is(.sliderBubbleTrack, .sliderBubble, .sliderBubble *, .sliderMarkerContainer, .sliderMarkerContainer *) {
    pointer-events: none !important;
}
${on} .videoOsdBottom .mdl-slider.mdl-slider.mdl-slider::-webkit-slider-thumb {
    opacity: 0;
}
${on} .videoOsdBottom :is(.osdPositionSlider, .osdVolumeSlider).mdl-slider.mdl-slider:is(:hover, :active, :focus-visible)::-webkit-slider-thumb,
${on} .videoOsdBottom .volumeButtons:hover .mdl-slider.mdl-slider.mdl-slider::-webkit-slider-thumb {
    opacity: 1;
}
/* Chapters are fine gaps in the line */
/* The page before leaves as soon as the player is there, not when its controls are */
/* After a film, the top bar comes a quarter of a second later than the page. Its place is kept. */
${on}[data-proteus-bar] #reactRoot main:first-child { margin-top: 56px; }
/* The page before a film. "visibility" would be handed down to each of its elements, this stops the browser
   from working on them at all. It keeps its height, so nothing jumps. */
${on}.transparentDocument .page:not(#videoOsdPage) { opacity: 0 !important; content-visibility: hidden; contain-intrinsic-block-size: auto 9000px; transition: opacity 0.12s linear, content-visibility 0.12s allow-discrete; }
/* The window draws the ground. If this one changed with each film, the whole page would be worked out again. */
${on} { background: none 0 0 transparent !important; }
${on} .videoOsdBottom .sliderMarkerContainer {
    z-index: 1;
    top: 50%;
}
${on} .videoOsdBottom .sliderContainer.sliderContainer.sliderContainer .sliderMarker.sliderMarker.sliderMarker {
    top: 0 !important;
    width: 2px !important;
    height: 3px !important;
    margin: 0 !important;
    border-radius: 0 !important;
    background: rgba(5, 6, 8, 0.75) !important;
    opacity: 1 !important;
    transform: translateY(-1.5px) !important;
    transition: none !important;
}
${on} .videoOsdBottom .sliderMarker.sliderMarker[style*="calc(0% "] {
    display: none;
}
/* The time under the pointer */
${on} .videoOsdBottom .sliderBubble.sliderBubble.sliderBubble.sliderBubble {
    top: -4px !important;
    padding: 4px 9px;
    border-radius: 6px !important;
    background: rgba(12, 14, 18, 0.9) !important;
    backdrop-filter: none !important;
    box-shadow: var(--proteus-line);
    transform: translate3d(-50%, -100%, 0);
    white-space: nowrap;
}
${on} .videoOsdBottom .sliderBubble :is(.sliderBubbleText, .chapterThumbText) {
    margin: 0 !important;
    padding: 0 !important;
    font-size: 13px !important;
    font-weight: 500;
    line-height: 1.45;
    letter-spacing: 0;
    font-variant-numeric: tabular-nums;
}
${on} .videoOsdBottom .sliderBubble .chapterThumbTextContainer {
    position: static;
    display: flex;
    flex-direction: row-reverse;
    justify-content: flex-end;
    align-items: baseline;
    gap: 8px;
    padding: 0;
    background: none;
}
${on} .videoOsdBottom .sliderBubble.sliderBubble .chapterThumbText-dim.chapterThumbText-dim {
    display: block !important;
    max-width: 260px;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--proteus-soft);
    font-weight: 400;
}
/* With pictures of the film */
${on} .videoOsdBottom .sliderBubble.sliderBubble.sliderBubble.sliderBubble:has(.chapterThumbWrapper) {
    padding: 4px;
    border-radius: 9px !important;
}
${on} .videoOsdBottom .sliderBubble .chapterThumbWrapper {
    border-radius: 6px;
}
${on} .videoOsdBottom .sliderBubble .chapterThumbWrapper + .chapterThumbTextContainer {
    padding: 5px 5px 2px;
}
/* The time next to the buttons, see proteusPlayer.js */
${on}.layout-desktop .videoOsdBottom .osdControls:has(.proteusClock) :is(.startTimeText, .endTimeText) {
    display: none;
}
${on}.layout-desktop .videoOsdBottom .osdControls .mdl-slider-container.flex-grow {
    margin-inline: -8px;
}
${on}.layout-desktop .videoOsdBottom .osdTimeText {
    display: flex;
    align-items: baseline;
    gap: 16px;
    margin-left: 14px;
    font-size: 13.5px;
    color: var(--proteus-soft);
}
.proteusClock {
    display: none;
}
${on}.layout-desktop .proteusClock {
    all: unset;
    display: inline-flex;
    gap: 6px;
    cursor: pointer;
    color: var(--proteus-ink);
    font-variant-numeric: tabular-nums;
}
${on}.layout-desktop .proteusClock > span + span {
    color: var(--proteus-soft);
}
${on}.layout-desktop .proteusClock:focus-visible {
    outline: 1.5px solid rgba(214, 226, 238, 0.8);
    outline-offset: 4px;
    border-radius: 4px;
}
/* The score that JellyfinEnhanced puts there */
${on}.layout-desktop .videoOsdBottom #je-osd-rating-container {
    order: 1;
}
${on}.layout-desktop .videoOsdBottom #je-osd-rating-container .je-chip.je-chip {
    color: var(--proteus-soft);
    font-size: 13.5px;
    font-weight: 400;
}
${on}.layout-desktop .videoOsdBottom .osdTimeText ~ * {
    order: 2;
}
${on}.layout-desktop .videoOsdBottom #je-osd-rating-container .je-star.je-star {
    color: var(--proteus-soft) !important;
}
/* Volume: the symbol and a short line */
${on}.layout-desktop .videoOsdBottom .volumeButtons {
    display: flex;
    align-items: center;
    margin-inline-end: 6px;
}
${on}.layout-desktop .videoOsdBottom .osdVolumeSliderContainer {
    width: 92px;
    margin: 0 4px 0 -2px;
}
${on}.layout-desktop .osdHeader .headerButton {
    border-radius: var(--proteus-field);
}

/* Menus of the player: names in full size, and a tick at the end instead of an empty column */
${on} .proteusMenu .actionSheet {
    min-width: 250px;
}
${on} .proteusMenu .actionSheetMenuItem {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 38px;
    margin: 0;
    padding: 0 10px 0 12px !important;
    font-size: 15px;
}
${on} .proteusMenu .actionSheetMenuItem .listItemBody {
    flex: 1;
    padding: 0 !important;
}
${on} .proteusMenu .actionSheetMenuItem .actionSheetItemText {
    font-size: 15px;
    font-weight: 400;
}
${on} .proteusMenu .actionsheetMenuItemIcon {
    order: 2;
    width: 18px;
    height: 18px;
    margin: 0 0 0 16px !important;
    padding: 0 !important;
    font-size: 18px !important;
}
${on} .proteusMenu .actionSheetMenuItem:has(.check) .actionSheetItemText {
    color: #fff;
    font-weight: 500;
}

/* Settings of the JellyfinEnhanced add-on. It writes its own colours into every element. */
${on} #jellyfin-enhanced-panel {
    border: 0 !important;
    border-radius: 14px !important;
    background: rgba(16, 19, 24, 0.9) !important;
    backdrop-filter: blur(24px) saturate(1.2) !important;
    box-shadow: var(--proteus-rim), 0 24px 70px rgba(0, 0, 0, 0.55) !important;
    color: var(--proteus-ink) !important;
}
${on} #jellyfin-enhanced-panel :is(.panel-header, .je-panel-nav, .je-panel-body, .je-panel-main) {
    background: none !important;
}
${on} #jellyfin-enhanced-panel .panel-header {
    border-bottom: 1px solid rgba(255, 255, 255, 0.07) !important;
}
${on} #jellyfin-enhanced-panel #jePanelTitle {
    background: none !important;
    -webkit-text-fill-color: currentColor !important;
    color: var(--proteus-ink) !important;
    font-size: 17px !important;
    font-weight: 600 !important;
}
${on} #jellyfin-enhanced-panel :is(#jePanelTitle, .tab-button, .je-pane-title) .je-emoji {
    display: none !important;
}
${on} #jellyfin-enhanced-panel .je-emoji {
    filter: grayscale(1) brightness(1.5);
    opacity: 0.6;
}
${on} #jellyfin-enhanced-panel [style*="border-left"] {
    border-left: 0 !important;
    border-radius: 9px !important;
    background: rgba(255, 255, 255, 0.028) !important;
    box-shadow: var(--proteus-line);
}
${on} #jellyfin-enhanced-panel [style*="00A4DC" i]:not(input):not(select) {
    color: var(--proteus-ink) !important;
}
${on} #jellyfin-enhanced-panel button:not([class]) {
    border: 0 !important;
    border-radius: var(--proteus-item) !important;
    background: var(--proteus-pane) !important;
    box-shadow: var(--proteus-line) !important;
    color: var(--proteus-ink) !important;
}
${on} #jellyfin-enhanced-panel :is(h1, h2, h3, h4, summary) {
    color: var(--proteus-ink) !important;
    font-weight: 600 !important;
}
${on} #jellyfin-enhanced-panel :is(.shortcuts-container h3, .shortcuts-container h4) {
    color: var(--proteus-soft) !important;
    font-size: 13.5px !important;
    font-weight: 500 !important;
}
${on} #jellyfin-enhanced-panel .tab-button {
    border: 0 !important;
    border-radius: var(--proteus-item) !important;
    background: none !important;
    color: var(--proteus-soft) !important;
    font-weight: 400 !important;
}
${on} #jellyfin-enhanced-panel .tab-button:hover {
    background: var(--proteus-glass) !important;
    color: #fff !important;
}
${on} #jellyfin-enhanced-panel .tab-button.active {
    background: var(--proteus-glass-strong) !important;
    color: #fff !important;
    font-weight: 500 !important;
}
${on} #jellyfin-enhanced-panel .tab-button::before {
    display: none !important;
}
${on} #jellyfin-enhanced-panel .je-panel-size {
    background: var(--proteus-glass) !important;
    border-radius: var(--proteus-item) !important;
}
${on} #jellyfin-enhanced-panel .je-panel-size-btn {
    border: 0 !important;
    border-radius: 5px !important;
    font-weight: 500 !important;
}
${on} #jellyfin-enhanced-panel :is(#closeSettingsPanel, .je-pane-back) {
    border-radius: var(--proteus-item) !important;
    background: var(--proteus-glass) !important;
}
${on} #jellyfin-enhanced-panel kbd {
    border: 0 !important;
    border-radius: 5px !important;
    background: var(--proteus-pane) !important;
    box-shadow: var(--proteus-line) !important;
    color: var(--proteus-ink) !important;
    font-family: inherit !important;
}
${on} #jellyfin-enhanced-panel :is(input[type="text"], input[type="search"], input[type="number"], input:not([type]), select, textarea) {
    min-height: 36px;
    padding: 0 12px !important;
    border: 0 !important;
    border-radius: var(--proteus-field) !important;
    background: rgba(255, 255, 255, 0.035) !important;
    box-shadow: var(--proteus-well) !important;
    color: var(--proteus-ink) !important;
    font-family: inherit !important;
    outline: none !important;
}
${on} #jellyfin-enhanced-panel :is(input[type="text"], input[type="search"], input[type="number"], input:not([type]), select, textarea):focus {
    box-shadow: inset 0 0 0 1px rgba(214, 226, 238, 0.7), var(--proteus-ring) !important;
}
${on} #jellyfin-enhanced-panel input[type="checkbox"] {
    appearance: none;
    flex: none;
    position: relative;
    width: 36px !important;
    height: 20px !important;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.06);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16);
    cursor: pointer;
    transition: background-color 0.16s ease;
}
${on} #jellyfin-enhanced-panel input[type="checkbox"]::after {
    content: "";
    position: absolute;
    left: 3px;
    top: 3px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: rgba(232, 238, 245, 0.72);
    transition: translate 0.18s var(--proteus-ease), background-color 0.16s ease;
}
${on} #jellyfin-enhanced-panel input[type="checkbox"]:checked {
    background: #dbe4ed;
    box-shadow: none;
}
${on} #jellyfin-enhanced-panel input[type="checkbox"]:checked::after {
    translate: 16px;
    background: #14181d;
}
${on} #jellyfin-enhanced-panel :is(input[type="range"], input[type="radio"], progress) {
    accent-color: #dbe4ed !important;
}
${on} #jellyfin-enhanced-panel a {
    background-color: var(--proteus-pane) !important;
    color: var(--proteus-ink) !important;
}
${on} #jellyfin-enhanced-panel :is(.je-mth, .je-mth *) {
    --je-mth-accent: #dbe4ed !important;
    --je-mth-sel: rgba(214, 226, 238, 0.22) !important;
}
${on} #jellyfin-enhanced-panel :is(.je-mth-pill, .je-mth-tile, .je-mth-preset, .preset-box) {
    border-radius: var(--proteus-field) !important;
}
${on} #jellyfin-enhanced-panel :is(.je-tag-looks-form, .je-mth-tp-undo) {
    border-color: rgba(255, 255, 255, 0.1) !important;
    background: rgba(255, 255, 255, 0.028) !important;
}
${on} #jellyfin-enhanced-panel .je-tag-looks-outcome {
    color: #dbe4ed !important;
}
${on} #jellyfin-enhanced-panel .je-tag-looks-save {
    border-color: transparent !important;
    background: var(--proteus-metal) !important;
    color: #11151a !important;
}
${on} :is(.itemDetailPage .mainDetailButtons, .itemDetailPage .detailsGroupItem, .MuiChip-root) {
    border-radius: var(--proteus-field) !important;
}
${on} .itemDetailPage .mainDetailButtons > .btnPlay.btnPlay {
    border-radius: var(--proteus-field) !important;
}
/* The chosen ones of these get a blue frame that no style sheet can change, so it is covered */
${on} #jellyfin-enhanced-panel .preset-box[style*="164, 220"] {
    position: relative;
    outline: 2px solid #dbe4ed;
    outline-offset: -2px;
}

/* What the system asks for */
@media (prefers-reduced-motion: reduce) {
    html:not([data-theme="light"]) :is(${controls}, .paper-icon-button-light, .checkboxOutline, .MuiCheckbox-root)::after,
    html:not([data-theme="light"]) :is(${controls}, .paper-icon-button-light, .checkboxOutline, .proteusList) {
        transition: none !important;
        animation: none !important;
    }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
    html:not([data-theme="light"]) {
        --proteus-veil: rgba(20, 24, 30, 0.98);
        --proteus-line: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
        --proteus-rim: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
        --proteus-well: inset 0 0 0 1px rgba(255, 255, 255, 0.5);
    }
    html:not([data-theme="light"]).layout-desktop :is(.MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root.MuiToolbar-root) {
        background: rgba(20, 24, 30, 0.96);
        backdrop-filter: none;
    }
}
`;

    // Known to the browser as a length, so that it can grow smoothly
    try {
        CSS.registerProperty({ name: '--proteus-glow', syntax: '<length>', inherits: false, initialValue: '0px' });
    } catch {
        // Already there, or not supported: the light then appears at once
    }

    // The browser sorts its rules by the last class of each, and only tries those that can fit. A rule
    // that ends in a choice, like ":is(.a, .b)", goes on the pile that is tried on every single element.
    // So the choice becomes a list of rules. All of its parts are one class, so none of them wins or
    // loses against another rule because of it.
    const sorted = css.replace(/^(html[^\n]*[ >~+]):is\((\.[\w-]+(?:, \.[\w-]+)+)\)([^\s{},]*)( \{|,)$/gm,
        (all, before, choice, after, end) => choice.split(', ').map(part => before + part + after).join(',\n') + end);
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(sorted);
    window.proteusSpread?.(sheet);

    const isOn = () => window.jmpInfo.settings?.main?.glassLook !== false;

    // Both looks are made from Jellyfin's dark theme. The web app keeps the themes in its storage.
    const { getItem, setItem } = Storage.prototype;
    Storage.prototype.getItem = function(key) {
        if (this === window.localStorage) {
            if (String(key).endsWith('-appTheme')) return 'dark';
            if (!isOn() && String(key).endsWith('-disableCustomCss')) return 'true';
        }
        return getItem.apply(this, arguments);
    };
    // What was only pretended must not be saved
    Storage.prototype.setItem = function(key) {
        if (this === window.localStorage && !isOn() && String(key).endsWith('-disableCustomCss')) return;
        setItem.apply(this, arguments);
    };
    // The theme of the server is a style element that the web app puts next to its pages
    const serverStyles = () => {
        for (const style of document.querySelectorAll('body style')) {
            if (style.closest('#reactRoot, body > div') && !style.id) style.media = isOn() ? '' : 'not all';
        }
    };

    // The choice in the display settings of Jellyfin
    const field = '#mui-component-select-theme';
    const chooser = new CSSStyleSheet();
    // The theme "Proteus Lens" lies on top of this one, see proteusLens.js
    const THEMES = { lens: 'Proteus Lens', glass: 'Proteus Glass', legacy: 'Legacy Jellyfin' };
    const themeOf = () => !isOn() ? 'legacy' : window.jmpInfo.settings.main.theme === 'glass' ? 'glass' : 'lens';
    const nameChooser = () => chooser.replaceSync(`
${field} { font-size: 0 !important; }
${field}::after { content: "${THEMES[themeOf()]}"; font-size: 1rem; }
${isOn() ? '' : `.MuiFormControl-root:has(> label input[name="disableCustomCss"]) { display: none !important; }`}
`);
    // A page that started without the theme of the server has to load it first
    const startedPlain = !isOn();
    const catchUp = () => {
        if (!isOn()) return;
        const box = document.querySelector('input[name="disableCustomCss"]');
        const user = window.ApiClient?.getCurrentUserId?.();
        if (box && box.checked !== (getItem.call(localStorage, `${user}-disableCustomCss`) === 'true')) box.click();
        const playing = window.proteusFilm?.()?.streams && document.querySelector('.videoPlayerContainer, .nowPlayingBar:not(.hide)');
        if (startedPlain && !playing) setTimeout(() => location.reload(), 250);
    };
    const chooseLook = e => {
        const box = e.target.closest?.(field);
        if (!box || (e.type === 'mousedown' && e.button !== 0) || (e.type === 'keydown' && !/^(Enter| |ArrowDown|ArrowUp)$/.test(e.key))) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const { row, show } = window.proteusMenu;
        show(Object.entries(THEMES).map(([theme, name]) => {
            const button = row(theme, name, '', themeOf() === theme ? 'check' : 'proteusNothing');
            button.addEventListener('click', () => {
                window.jmpInfo.settings.main.glassLook = theme !== 'legacy';
                window.jmpInfo.settings.main.theme = theme;
            });
            return button;
        }), box);
    };
    for (const name of ['mousedown', 'keydown']) document.addEventListener(name, chooseLook, true);

    // The light follows the pointer only over pictures, buttons and fields, at most once per frame.
    let target = null;
    let event = null;
    const move = () => {
        const { clientX, clientY } = event;
        // (Proteus Lens lights the pictures in its own way)
        const card = target?.matches(controls) ? target : document.documentElement.dataset.proteus === 'lens' ? null : target?.querySelector('.cardScalable');
        const box = card && window.proteusBox(card);
        if (card && !box) return requestAnimationFrame(move);
        event = null;
        if (!card) return;
        card.style.setProperty('--proteus-x', `${Math.round(clientX - box.left)}px`);
        card.style.setProperty('--proteus-y', `${Math.round(clientY - box.top)}px`);
    };
    // While the page scrolls, posters pass below a pointer that rests. That needs no light.
    let scrolled = 0;
    document.addEventListener('scroll', e => { scrolled = e.timeStamp; }, { capture: true, passive: true });
    const onMove = e => {
        if (e.timeStamp - scrolled < 150) return;
        target = e.target.closest?.(`${controls}, .cardBox:not(.visualCardBox)`);
        if (!target) return;
        if (!event) requestAnimationFrame(move);
        event = e;
    };

    // The bars at the top bend what is behind their rim, as thick glass does. For that, a small
    // picture tells the browser how far to shift each point: not at all in the middle, and
    // more and more towards the rim. It costs as much as the plain blur that it replaces. The
    // browser passes this picture on with each step of scrolling, so it is a small one.
    const RIM = 20;
    let lenses = 0;
    const maps = new Map();
    const drawMap = (w, h) => {
        const r = h / 2;
        const canvas = document.createElement('canvas');
        const columns = canvas.width = Math.ceil(w / 8);
        const rows = canvas.height = Math.ceil(h / 2);
        const context = canvas.getContext('2d');
        const picture = context.createImageData(columns, rows);
        for (let row = 0, i = 0; row < rows; row++) {
            for (let column = 0; column < columns; column++, i += 4) {
                const x = (column + 0.5) * w / columns, y = (row + 0.5) * h / rows;
                const dx = x - Math.max(r, Math.min(w - r, x)), dy = y - r;
                const far = Math.hypot(dx, dy) || 1;
                const near = Math.max(0, 1 - Math.max(0, r - far) / RIM);
                const shift = near * near * (1.4 - 0.4 * near) * 127;
                picture.data[i] = 128 - dx / far * shift;
                picture.data[i + 1] = 128 - dy / far * shift;
                picture.data[i + 2] = 128;
                picture.data[i + 3] = 255;
            }
        }
        context.putImageData(picture, 0, 0);
        return canvas.toDataURL();
    };
    const bend = bar => {
        const w = bar.offsetWidth, h = bar.offsetHeight;
        // (the bars of "Proteus Lens" have no glass)
        if (w < h || !h || document.documentElement.dataset.proteus === 'lens') return;
        // The width goes back and forth with the scroll bar, so the last few are kept
        const size = `${w}x${h}`;
        if (!maps.has(size)) maps.set(size, drawMap(w, h));
        if (maps.size > 4) maps.delete(maps.keys().next().value);
        bar.proteusLens ??= Object.assign(document.createElement('div'), { className: 'proteusLens' });
        const id = bar.dataset.proteusLens ??= `proteusLens${++lenses}`;
        const area = `x="0" y="0" width="${w}" height="${h}"`;
        bar.proteusLens.innerHTML = `<svg width="0" height="0" aria-hidden="true"><filter id="${id}" ${area} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
            <feImage href="${maps.get(size)}" ${area} preserveAspectRatio="none" result="map"/><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="soft"/>
            <feDisplacementMap in="soft" in2="map" scale="46" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
        document.body.append(bar.proteusLens);
        bar.style.setProperty('--proteus-bend', `url(#${id})`);
        warmUp(bar, id);
    };
    // The graphics chip has to prepare this effect when it is used for the first time, and the
    // page then stands still for 50 ms. So that does not happen with the first step of scrolling,
    // it is used once now, while nobody does anything, for a copy that can not be seen.
    let warm = false;
    const warmUp = (bar, id) => {
        if (warm) return;
        warm = true;
        const { left, top, width, height } = bar.getBoundingClientRect();
        const copy = document.createElement('div');
        copy.className = 'proteusWarm';
        copy.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px;backdrop-filter:url(#${id}) saturate(1.35)`;
        document.body.append(copy);
        setTimeout(() => copy.remove(), 500);
    };
    const waiting = new Map();
    const bars = new ResizeObserver(entries => {
        for (const { target: bar } of entries) {
            // While the window is resized, the plain blur is enough
            bar.style.removeProperty('--proteus-bend');
            clearTimeout(waiting.get(bar));
            waiting.set(bar, setTimeout(() => {
                waiting.delete(bar);
                requestIdleCallback(() => bar.isConnected && bend(bar), { timeout: 3000 });
            }, 200));
        }
    });
    const seen = new Set();
    const findBars = () => {
        for (const bar of seen) {
            if (bar.isConnected) continue;
            seen.delete(bar);
            bars.unobserve(bar);
            bar.proteusLens?.remove();
        }
        if (!isOn() || !document.documentElement.classList.contains('layout-desktop')) return;
        for (const bar of document.querySelectorAll('.MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root')) {
            if (seen.has(bar)) continue;
            seen.add(bar);
            bars.observe(bar);
        }
    };
    // Whether something lies behind the bars. Asking the page for its position on every step of
    // scrolling makes the browser work out the whole page each time (30 ms). Instead, the
    // browser tells when the first two pixels of the page come and go.
    let over = false;
    const markBars = (is = over) => {
        for (const bar of seen) if (is !== 'proteusOver' in bar.dataset) bar.toggleAttribute('data-proteus-over', is);
    };
    window.proteusBars = markBars;      // for the quick copies, see proteusHome.js
    const top = Object.assign(document.createElement('div'), { className: 'proteusTop' });
    new IntersectionObserver(entries => {
        over = !entries.at(-1).isIntersecting;
        markBars();
    }).observe(top);
    document.addEventListener('viewshow', () => setTimeout(() => {
        if (!top.isConnected) document.body.append(top);
        findBars();
        markBars();
    }, 300));

    // The window bar follows a light theme
    let light = false;
    const tellTheme = () => {
        const now = document.documentElement.dataset.theme === 'light';
        if (now === light) return;
        light = now;
        window.apiPromise.then(api => api.window.setLightPage?.(light));
    };
    document.addEventListener('DOMContentLoaded', () => {
        new MutationObserver(tellTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        tellTheme();
    });

    // The sign-in page gets the logo, with light in fog behind it.
    let login = null;
    let removeFog = null;
    const leaveLogin = () => {
        removeFog?.();
        removeFog = null;
        login = null;
        document.documentElement.classList.remove('proteusLogin');
    };
    const enterLogin = page => {
        leaveLogin();
        login = page;
        let logo = page.querySelector('.proteusLogo');
        if (!isOn() || document.documentElement.dataset.theme === 'light') {
            logo?.remove();
            return;
        }
        if (!logo) {
            logo = document.createElement('div');
            logo.className = 'proteusLogo';
            const image = document.createElement('img');
            image.alt = '';
            image.src = 'data:image/svg+xml,' + encodeURIComponent(loginDrawing);
            logo.append(image);
            page.firstElementChild.classList.add('proteusCard');
            page.firstElementChild.prepend(logo);
        }
        document.documentElement.classList.add('proteusLogin');
        removeFog = window.proteusFog(logo);
    };
    document.addEventListener('viewbeforeshow', e => {
        if (e.target.matches?.('.page')) document.documentElement.toggleAttribute('data-proteus-bar', !e.target.matches('#videoOsdPage, #loginPage, .standalonePage'));
    });

    // Until then the window shows its start picture. The home page first has to have something to show.
    document.addEventListener('viewshow', () => window.apiPromise.then(api => {
        const since = performance.now();
        const look = () => {
            const isEmpty = /^#?\/?(home|$)/.test(location.hash.replace(/^#\//, '')) && !document.querySelector('.proteusHome, .page:not(.hide) .verticalSection .card');
            if (isEmpty && performance.now() - since < 3000) setTimeout(look, 40);
            else api.system.reportPage('shown');
        };
        look();
    }), { once: true });
    document.addEventListener('viewshow', e => {
        if (e.target.id === 'loginPage') enterLogin(e.target);
        else leaveLogin();
    });

    // The name of the server leads to an address without a page, from where the web app goes on to
    // the home page. On the way it shows a button to go back for a moment. This goes there directly.
    document.addEventListener('click', e => {
        const link = e.target.closest?.('.MuiAppBar-root a[href="#/"], .MuiAppBar-root a[href$="/web/#/"]');
        if (!link || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (/^#[/]home([?]tab=0)?$/.test(location.hash)) window.scrollTo({ top: 0, behavior: 'smooth' });
        else location.hash = '#/home';
    }, true);

    // KefinTweaks dresses the home page for the season, with a picture behind it and snow on
    // top. It leaves out what is already marked as done, so none of that is even loaded.
    const noSeason = () => {
        document.body.dataset.seasonalBackground = 'off';
        document.body.dataset.seasonalAnimations = 'off';
    };
    if (document.body) noSeason();
    else document.addEventListener('DOMContentLoaded', noSeason);

    const apply = on => {
        const others = document.adoptedStyleSheets.filter(s => s !== sheet && s !== chooser);
        nameChooser();
        document.adoptedStyleSheets = on ? [...others, chooser, sheet] : [...others, chooser];
        serverStyles();
        document.removeEventListener('pointermove', onMove);
        if (on) document.addEventListener('pointermove', onMove, { passive: true });
        if (login) enterLogin(login);
    };

    apply(isOn());
    let before = isOn();
    window.jmpInfo.settingsUpdate?.push(section => {
        if (section !== 'main') return;
        apply(isOn());
        // (asks for their size again, in case the next theme has glass)
        for (const bar of seen) {
            bars.unobserve(bar);
            bars.observe(bar);
        }
        if (isOn() !== before) {
            before = isOn();
            catchUp();
        }
    });
})();
