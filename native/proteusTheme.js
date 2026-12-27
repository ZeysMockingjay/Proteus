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
    const drawing = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 240" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(120 122) scale(0.92) translate(-120 -111)"><defs><linearGradient id="body" gradientUnits="userSpaceOnUse" x1="120" y1="16" x2="120" y2="214"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#d6e0ea"/><stop offset=".62" stop-color="#93a5b8"/><stop offset="1" stop-color="#d3dee9"/></linearGradient><linearGradient id="rim" gradientUnits="userSpaceOnUse" x1="120" y1="16" x2="120" y2="214"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#eef4fa" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient><linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="120" y2="130"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="flare"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".18" stop-color="#eef6ff" stop-opacity=".5"/><stop offset=".5" stop-color="#bcd6f5" stop-opacity=".12"/><stop offset="1" stop-color="#9fc0e8" stop-opacity="0"/></radialGradient><filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="11"/></filter></defs><g filter="url(#glow)" opacity=".38"><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="#0b1118" fill-opacity=".2"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#sheen)"/></g><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="#0b1118" fill-opacity=".2"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#sheen)"/><circle cx="120" cy="20" r="40" fill="url(#flare)"/></g><path transform="translate(221 166)" d="M33.8 -84.2 C44.8 -84.2 52.8 -82.1 57.8 -77.8 C62.9 -73.4 65.4 -67.3 65.4 -59.5 C65.4 -54.8 64.3 -50.5 62.2 -46.4 C60.2 -42.4 56.7 -39.1 51.8 -36.6 C46.8 -34.1 40.2 -32.8 31.7 -32.8 L22.1 -32.8 L22.1 0.0 L11.5 0.0 L11.5 -84.2 Z M32.8 -75.2 L22.1 -75.2 L22.1 -41.9 L30.6 -41.9 C38.6 -41.9 44.6 -43.2 48.5 -45.8 C52.4 -48.4 54.4 -52.8 54.4 -59.0 C54.4 -64.4 52.7 -68.5 49.2 -71.2 C45.7 -73.8 40.3 -75.2 32.8 -75.2 Z M71.4 0.0 M128.1 -84.2 C138.5 -84.2 146.3 -82.3 151.3 -78.3 C156.3 -74.3 158.8 -68.3 158.8 -60.3 C158.8 -55.8 157.9 -52.1 156.3 -49.1 C154.6 -46.1 152.5 -43.7 150.0 -42.0 C147.4 -40.2 144.7 -38.8 141.9 -37.8 L165.0 0.0 L152.6 0.0 L132.2 -34.8 L115.5 -34.8 L115.5 0.0 L104.8 0.0 L104.8 -84.2 Z M127.5 -75.0 L115.5 -75.0 L115.5 -43.8 L128.1 -43.8 C134.9 -43.8 139.9 -45.1 143.1 -47.8 C146.2 -50.6 147.8 -54.6 147.8 -59.8 C147.8 -65.3 146.1 -69.2 142.8 -71.6 C139.5 -73.9 134.4 -75.0 127.5 -75.0 Z M166.8 0.0 M273.7 -42.2 C273.7 -33.5 272.3 -25.9 269.3 -19.4 C266.4 -12.9 262.0 -7.9 256.3 -4.2 C250.5 -0.6 243.4 1.2 234.9 1.2 C226.2 1.2 218.9 -0.6 213.1 -4.2 C207.4 -7.9 203.1 -12.9 200.2 -19.5 C197.4 -26.0 196.0 -33.6 196.0 -42.4 C196.0 -51.0 197.4 -58.6 200.2 -65.0 C203.1 -71.5 207.4 -76.5 213.1 -80.1 C218.9 -83.7 226.2 -85.5 235.0 -85.5 C243.4 -85.5 250.5 -83.8 256.3 -80.2 C262.0 -76.6 266.4 -71.6 269.3 -65.1 C272.3 -58.6 273.7 -51.0 273.7 -42.2 Z M207.2 -42.2 C207.2 -31.6 209.4 -23.3 213.9 -17.2 C218.4 -11.1 225.4 -8.0 234.9 -8.0 C244.5 -8.0 251.5 -11.1 255.9 -17.2 C260.3 -23.3 262.5 -31.6 262.5 -42.2 C262.5 -52.9 260.3 -61.2 255.9 -67.2 C251.5 -73.2 244.6 -76.2 235.0 -76.2 C225.5 -76.2 218.5 -73.2 214.0 -67.2 C209.4 -61.2 207.2 -52.9 207.2 -42.2 Z M280.9 0.0 M341.1 0.0 L330.4 0.0 L330.4 -74.9 L304.1 -74.9 L304.1 -84.2 L367.3 -84.2 L367.3 -74.9 L341.1 -74.9 Z M368.6 0.0 M449.1 0.0 L402.0 0.0 L402.0 -84.2 L449.1 -84.2 L449.1 -74.9 L412.6 -74.9 L412.6 -48.6 L447.0 -48.6 L447.0 -39.4 L412.6 -39.4 L412.6 -9.3 L449.1 -9.3 Z M456.2 0.0 M553.7 -29.7 C553.7 -23.9 552.5 -18.7 550.1 -14.0 C547.8 -9.3 544.2 -5.6 539.3 -2.9 C534.5 -0.2 528.3 1.2 520.9 1.2 C510.4 1.2 502.4 -1.7 497.0 -7.4 C491.5 -13.1 488.8 -20.6 488.8 -30.0 L488.8 -84.2 L499.4 -84.2 L499.4 -29.6 C499.4 -22.8 501.2 -17.5 504.9 -13.7 C508.5 -9.9 514.1 -8.0 521.5 -8.0 C529.1 -8.0 534.6 -10.1 538.0 -14.1 C541.5 -18.1 543.2 -23.4 543.2 -29.7 L543.2 -84.2 L553.7 -84.2 Z M564.4 0.0 M645.7 -22.5 C645.7 -15.1 642.9 -9.2 637.5 -5.1 C632.1 -0.9 624.8 1.2 615.6 1.2 C610.8 1.2 606.5 0.8 602.5 0.1 C598.5 -0.6 595.1 -1.6 592.4 -2.8 L592.4 -13.0 C595.3 -11.7 598.8 -10.6 603.0 -9.6 C607.2 -8.5 611.6 -8.0 616.0 -8.0 C622.3 -8.0 627.1 -9.2 630.2 -11.7 C633.4 -14.1 635.0 -17.4 635.0 -21.6 C635.0 -24.3 634.4 -26.7 633.3 -28.5 C632.1 -30.4 630.1 -32.2 627.2 -33.8 C624.3 -35.4 620.3 -37.1 615.2 -38.9 C608.0 -41.5 602.6 -44.7 599.0 -48.5 C595.3 -52.3 593.5 -57.4 593.5 -64.0 C593.5 -68.4 594.6 -72.3 596.9 -75.5 C599.2 -78.6 602.4 -81.1 606.4 -82.8 C610.5 -84.6 615.1 -85.4 620.4 -85.4 C625.0 -85.4 629.3 -85.0 633.2 -84.1 C637.0 -83.3 640.5 -82.1 643.7 -80.7 L640.3 -71.6 C637.4 -72.9 634.3 -73.9 630.8 -74.8 C627.4 -75.7 623.9 -76.1 620.2 -76.1 C614.9 -76.1 610.9 -75.0 608.2 -72.8 C605.6 -70.5 604.2 -67.5 604.2 -63.8 C604.2 -61.0 604.8 -58.6 606.0 -56.8 C607.2 -54.9 609.1 -53.2 611.8 -51.7 C614.5 -50.2 618.1 -48.6 622.6 -46.8 C627.6 -45.0 631.8 -43.1 635.2 -41.0 C638.6 -38.9 641.2 -36.4 643.0 -33.5 C644.8 -30.6 645.7 -26.9 645.7 -22.5 Z M651.2 0.0" fill="#e4ebf2"/></svg>';
    const banner = 'data:image/svg+xml,' + encodeURIComponent(drawing);
    // Only the sign at the start of it
    const sign = 'data:image/svg+xml,' + encodeURIComponent(drawing.replace(/viewBox="[^"]*"/, 'width="224" height="224" viewBox="8 10 224 224"'));
    // For the sign-in page: proteus/login.svg
    const loginDrawing = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 346" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(80 24)"><defs><linearGradient id="body" gradientUnits="userSpaceOnUse" x1="120" y1="16" x2="120" y2="214"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#d6e0ea"/><stop offset=".62" stop-color="#93a5b8"/><stop offset="1" stop-color="#d3dee9"/></linearGradient><linearGradient id="rim" gradientUnits="userSpaceOnUse" x1="120" y1="16" x2="120" y2="214"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#eef4fa" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient><linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="120" y1="40" x2="120" y2="130"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="flare"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".18" stop-color="#eef6ff" stop-opacity=".5"/><stop offset=".5" stop-color="#bcd6f5" stop-opacity=".12"/><stop offset="1" stop-color="#9fc0e8" stop-opacity="0"/></radialGradient><filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="11"/></filter></defs><g filter="url(#glow)" opacity=".38"><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="#0b1118" fill-opacity=".2"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#sheen)"/></g><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#sheen)"/><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="#0b1118" fill-opacity=".2"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#body)" stroke="url(#rim)" stroke-width="2.8"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#sheen)"/><circle cx="120" cy="20" r="40" fill="url(#flare)"/></g><g transform="translate(36 330) scale(.508)"><path d="M33.8 -84.2 C44.8 -84.2 52.8 -82.1 57.8 -77.8 C62.9 -73.4 65.4 -67.3 65.4 -59.5 C65.4 -54.8 64.3 -50.5 62.2 -46.4 C60.2 -42.4 56.7 -39.1 51.8 -36.6 C46.8 -34.1 40.2 -32.8 31.7 -32.8 L22.1 -32.8 L22.1 0.0 L11.5 0.0 L11.5 -84.2 Z M32.8 -75.2 L22.1 -75.2 L22.1 -41.9 L30.6 -41.9 C38.6 -41.9 44.6 -43.2 48.5 -45.8 C52.4 -48.4 54.4 -52.8 54.4 -59.0 C54.4 -64.4 52.7 -68.5 49.2 -71.2 C45.7 -73.8 40.3 -75.2 32.8 -75.2 Z M71.4 0.0 M128.1 -84.2 C138.5 -84.2 146.3 -82.3 151.3 -78.3 C156.3 -74.3 158.8 -68.3 158.8 -60.3 C158.8 -55.8 157.9 -52.1 156.3 -49.1 C154.6 -46.1 152.5 -43.7 150.0 -42.0 C147.4 -40.2 144.7 -38.8 141.9 -37.8 L165.0 0.0 L152.6 0.0 L132.2 -34.8 L115.5 -34.8 L115.5 0.0 L104.8 0.0 L104.8 -84.2 Z M127.5 -75.0 L115.5 -75.0 L115.5 -43.8 L128.1 -43.8 C134.9 -43.8 139.9 -45.1 143.1 -47.8 C146.2 -50.6 147.8 -54.6 147.8 -59.8 C147.8 -65.3 146.1 -69.2 142.8 -71.6 C139.5 -73.9 134.4 -75.0 127.5 -75.0 Z M166.8 0.0 M273.7 -42.2 C273.7 -33.5 272.3 -25.9 269.3 -19.4 C266.4 -12.9 262.0 -7.9 256.3 -4.2 C250.5 -0.6 243.4 1.2 234.9 1.2 C226.2 1.2 218.9 -0.6 213.1 -4.2 C207.4 -7.9 203.1 -12.9 200.2 -19.5 C197.4 -26.0 196.0 -33.6 196.0 -42.4 C196.0 -51.0 197.4 -58.6 200.2 -65.0 C203.1 -71.5 207.4 -76.5 213.1 -80.1 C218.9 -83.7 226.2 -85.5 235.0 -85.5 C243.4 -85.5 250.5 -83.8 256.3 -80.2 C262.0 -76.6 266.4 -71.6 269.3 -65.1 C272.3 -58.6 273.7 -51.0 273.7 -42.2 Z M207.2 -42.2 C207.2 -31.6 209.4 -23.3 213.9 -17.2 C218.4 -11.1 225.4 -8.0 234.9 -8.0 C244.5 -8.0 251.5 -11.1 255.9 -17.2 C260.3 -23.3 262.5 -31.6 262.5 -42.2 C262.5 -52.9 260.3 -61.2 255.9 -67.2 C251.5 -73.2 244.6 -76.2 235.0 -76.2 C225.5 -76.2 218.5 -73.2 214.0 -67.2 C209.4 -61.2 207.2 -52.9 207.2 -42.2 Z M280.9 0.0 M341.1 0.0 L330.4 0.0 L330.4 -74.9 L304.1 -74.9 L304.1 -84.2 L367.3 -84.2 L367.3 -74.9 L341.1 -74.9 Z M368.6 0.0 M449.1 0.0 L402.0 0.0 L402.0 -84.2 L449.1 -84.2 L449.1 -74.9 L412.6 -74.9 L412.6 -48.6 L447.0 -48.6 L447.0 -39.4 L412.6 -39.4 L412.6 -9.3 L449.1 -9.3 Z M456.2 0.0 M553.7 -29.7 C553.7 -23.9 552.5 -18.7 550.1 -14.0 C547.8 -9.3 544.2 -5.6 539.3 -2.9 C534.5 -0.2 528.3 1.2 520.9 1.2 C510.4 1.2 502.4 -1.7 497.0 -7.4 C491.5 -13.1 488.8 -20.6 488.8 -30.0 L488.8 -84.2 L499.4 -84.2 L499.4 -29.6 C499.4 -22.8 501.2 -17.5 504.9 -13.7 C508.5 -9.9 514.1 -8.0 521.5 -8.0 C529.1 -8.0 534.6 -10.1 538.0 -14.1 C541.5 -18.1 543.2 -23.4 543.2 -29.7 L543.2 -84.2 L553.7 -84.2 Z M564.4 0.0 M645.7 -22.5 C645.7 -15.1 642.9 -9.2 637.5 -5.1 C632.1 -0.9 624.8 1.2 615.6 1.2 C610.8 1.2 606.5 0.8 602.5 0.1 C598.5 -0.6 595.1 -1.6 592.4 -2.8 L592.4 -13.0 C595.3 -11.7 598.8 -10.6 603.0 -9.6 C607.2 -8.5 611.6 -8.0 616.0 -8.0 C622.3 -8.0 627.1 -9.2 630.2 -11.7 C633.4 -14.1 635.0 -17.4 635.0 -21.6 C635.0 -24.3 634.4 -26.7 633.3 -28.5 C632.1 -30.4 630.1 -32.2 627.2 -33.8 C624.3 -35.4 620.3 -37.1 615.2 -38.9 C608.0 -41.5 602.6 -44.7 599.0 -48.5 C595.3 -52.3 593.5 -57.4 593.5 -64.0 C593.5 -68.4 594.6 -72.3 596.9 -75.5 C599.2 -78.6 602.4 -81.1 606.4 -82.8 C610.5 -84.6 615.1 -85.4 620.4 -85.4 C625.0 -85.4 629.3 -85.0 633.2 -84.1 C637.0 -83.3 640.5 -82.1 643.7 -80.7 L640.3 -71.6 C637.4 -72.9 634.3 -73.9 630.8 -74.8 C627.4 -75.7 623.9 -76.1 620.2 -76.1 C614.9 -76.1 610.9 -75.0 608.2 -72.8 C605.6 -70.5 604.2 -67.5 604.2 -63.8 C604.2 -61.0 604.8 -58.6 606.0 -56.8 C607.2 -54.9 609.1 -53.2 611.8 -51.7 C614.5 -50.2 618.1 -48.6 622.6 -46.8 C627.6 -45.0 631.8 -43.1 635.2 -41.0 C638.6 -38.9 641.2 -36.4 643.0 -33.5 C644.8 -30.6 645.7 -26.9 645.7 -22.5 Z M651.2 0.0" stroke="#05070a" stroke-width="26" opacity=".62" filter="url(#glow)"/><path d="M33.8 -84.2 C44.8 -84.2 52.8 -82.1 57.8 -77.8 C62.9 -73.4 65.4 -67.3 65.4 -59.5 C65.4 -54.8 64.3 -50.5 62.2 -46.4 C60.2 -42.4 56.7 -39.1 51.8 -36.6 C46.8 -34.1 40.2 -32.8 31.7 -32.8 L22.1 -32.8 L22.1 0.0 L11.5 0.0 L11.5 -84.2 Z M32.8 -75.2 L22.1 -75.2 L22.1 -41.9 L30.6 -41.9 C38.6 -41.9 44.6 -43.2 48.5 -45.8 C52.4 -48.4 54.4 -52.8 54.4 -59.0 C54.4 -64.4 52.7 -68.5 49.2 -71.2 C45.7 -73.8 40.3 -75.2 32.8 -75.2 Z M71.4 0.0 M128.1 -84.2 C138.5 -84.2 146.3 -82.3 151.3 -78.3 C156.3 -74.3 158.8 -68.3 158.8 -60.3 C158.8 -55.8 157.9 -52.1 156.3 -49.1 C154.6 -46.1 152.5 -43.7 150.0 -42.0 C147.4 -40.2 144.7 -38.8 141.9 -37.8 L165.0 0.0 L152.6 0.0 L132.2 -34.8 L115.5 -34.8 L115.5 0.0 L104.8 0.0 L104.8 -84.2 Z M127.5 -75.0 L115.5 -75.0 L115.5 -43.8 L128.1 -43.8 C134.9 -43.8 139.9 -45.1 143.1 -47.8 C146.2 -50.6 147.8 -54.6 147.8 -59.8 C147.8 -65.3 146.1 -69.2 142.8 -71.6 C139.5 -73.9 134.4 -75.0 127.5 -75.0 Z M166.8 0.0 M273.7 -42.2 C273.7 -33.5 272.3 -25.9 269.3 -19.4 C266.4 -12.9 262.0 -7.9 256.3 -4.2 C250.5 -0.6 243.4 1.2 234.9 1.2 C226.2 1.2 218.9 -0.6 213.1 -4.2 C207.4 -7.9 203.1 -12.9 200.2 -19.5 C197.4 -26.0 196.0 -33.6 196.0 -42.4 C196.0 -51.0 197.4 -58.6 200.2 -65.0 C203.1 -71.5 207.4 -76.5 213.1 -80.1 C218.9 -83.7 226.2 -85.5 235.0 -85.5 C243.4 -85.5 250.5 -83.8 256.3 -80.2 C262.0 -76.6 266.4 -71.6 269.3 -65.1 C272.3 -58.6 273.7 -51.0 273.7 -42.2 Z M207.2 -42.2 C207.2 -31.6 209.4 -23.3 213.9 -17.2 C218.4 -11.1 225.4 -8.0 234.9 -8.0 C244.5 -8.0 251.5 -11.1 255.9 -17.2 C260.3 -23.3 262.5 -31.6 262.5 -42.2 C262.5 -52.9 260.3 -61.2 255.9 -67.2 C251.5 -73.2 244.6 -76.2 235.0 -76.2 C225.5 -76.2 218.5 -73.2 214.0 -67.2 C209.4 -61.2 207.2 -52.9 207.2 -42.2 Z M280.9 0.0 M341.1 0.0 L330.4 0.0 L330.4 -74.9 L304.1 -74.9 L304.1 -84.2 L367.3 -84.2 L367.3 -74.9 L341.1 -74.9 Z M368.6 0.0 M449.1 0.0 L402.0 0.0 L402.0 -84.2 L449.1 -84.2 L449.1 -74.9 L412.6 -74.9 L412.6 -48.6 L447.0 -48.6 L447.0 -39.4 L412.6 -39.4 L412.6 -9.3 L449.1 -9.3 Z M456.2 0.0 M553.7 -29.7 C553.7 -23.9 552.5 -18.7 550.1 -14.0 C547.8 -9.3 544.2 -5.6 539.3 -2.9 C534.5 -0.2 528.3 1.2 520.9 1.2 C510.4 1.2 502.4 -1.7 497.0 -7.4 C491.5 -13.1 488.8 -20.6 488.8 -30.0 L488.8 -84.2 L499.4 -84.2 L499.4 -29.6 C499.4 -22.8 501.2 -17.5 504.9 -13.7 C508.5 -9.9 514.1 -8.0 521.5 -8.0 C529.1 -8.0 534.6 -10.1 538.0 -14.1 C541.5 -18.1 543.2 -23.4 543.2 -29.7 L543.2 -84.2 L553.7 -84.2 Z M564.4 0.0 M645.7 -22.5 C645.7 -15.1 642.9 -9.2 637.5 -5.1 C632.1 -0.9 624.8 1.2 615.6 1.2 C610.8 1.2 606.5 0.8 602.5 0.1 C598.5 -0.6 595.1 -1.6 592.4 -2.8 L592.4 -13.0 C595.3 -11.7 598.8 -10.6 603.0 -9.6 C607.2 -8.5 611.6 -8.0 616.0 -8.0 C622.3 -8.0 627.1 -9.2 630.2 -11.7 C633.4 -14.1 635.0 -17.4 635.0 -21.6 C635.0 -24.3 634.4 -26.7 633.3 -28.5 C632.1 -30.4 630.1 -32.2 627.2 -33.8 C624.3 -35.4 620.3 -37.1 615.2 -38.9 C608.0 -41.5 602.6 -44.7 599.0 -48.5 C595.3 -52.3 593.5 -57.4 593.5 -64.0 C593.5 -68.4 594.6 -72.3 596.9 -75.5 C599.2 -78.6 602.4 -81.1 606.4 -82.8 C610.5 -84.6 615.1 -85.4 620.4 -85.4 C625.0 -85.4 629.3 -85.0 633.2 -84.1 C637.0 -83.3 640.5 -82.1 643.7 -80.7 L640.3 -71.6 C637.4 -72.9 634.3 -73.9 630.8 -74.8 C627.4 -75.7 623.9 -76.1 620.2 -76.1 C614.9 -76.1 610.9 -75.0 608.2 -72.8 C605.6 -70.5 604.2 -67.5 604.2 -63.8 C604.2 -61.0 604.8 -58.6 606.0 -56.8 C607.2 -54.9 609.1 -53.2 611.8 -51.7 C614.5 -50.2 618.1 -48.6 622.6 -46.8 C627.6 -45.0 631.8 -43.1 635.2 -41.0 C638.6 -38.9 641.2 -36.4 643.0 -33.5 C644.8 -30.6 645.7 -26.9 645.7 -22.5 Z M651.2 0.0" fill="#eef3f8"/></g></svg>';
    // Its edges, as a faint picture behind the pages
    const trace = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="50 0 140 222" fill="none" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfeaf6" stop-opacity=".2"/><stop offset="1" stop-color="#dfeaf6" stop-opacity=".07"/></linearGradient><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfeaf6" stop-opacity=".075"/><stop offset="1" stop-color="#dfeaf6" stop-opacity=".02"/></linearGradient></defs><path d="M120.00 8 C126.10 30 163.92 118 176.12 152 C161.48 160 137.08 170 120.00 214 C102.92 170 78.52 160 63.88 152 C76.08 118 113.90 30 120.00 8 Z" fill="url(#f)" stroke="url(#t)" stroke-width=".4"/><path d="M120.00 48 C123.66 64 135.86 118 141.96 146 C135.86 152 126.10 164 120.00 186 C113.90 164 104.14 152 98.04 146 C104.14 118 116.34 64 120.00 48 Z" fill="url(#f)" stroke="url(#t)" stroke-width=".4"/></svg>';
    const tick = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14"><path d="M3 7.4 5.9 10.2 11 4.4" fill="none" stroke="#11151a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    const lightTick = tick.replace('%2311151a', '%23e9eef4');
    const edges = 'data:image/svg+xml,' + encodeURIComponent(trace);

    // What lights up under the pointer
    const controls = '.raised, .fab, .btnPlay, .MuiButton-root, .smart-search-btn, .emby-input, .emby-textarea, .emby-select, .MuiFilledInput-root, .MuiOutlinedInput-root';

    const css = `
html:not([data-theme="light"]) {
    --proteus-silver: 200 214 228;
    --proteus-glass: rgba(255, 255, 255, 0.07);
    --proteus-glass-strong: rgba(255, 255, 255, 0.12);
    --proteus-solid: rgba(21, 25, 31, 0.94);
    --proteus-veil: rgba(24, 29, 36, 0.74);
    /* The material. Glass bends light at its rim, so two opposite corners shine, and the rest
       of the edge is only a thin line. All of it are shadows, which cost nothing to keep. */
    --proteus-line: inset 0 0 0 1px rgba(255, 255, 255, 0.075), inset 1px 1px 1px -0.4px rgba(255, 255, 255, 0.4), inset -1px -1px 1px -0.4px rgba(255, 255, 255, 0.2);
    /* The same for the many small labels on the posters, without the soft part */
    --proteus-hair: inset 0 0 0 1px rgba(255, 255, 255, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.16);
    /* Larger pieces are thicker: light also reaches a little into them */
    --proteus-thick: inset 0 0 0 1px rgba(255, 255, 255, 0.07), inset 1.5px 1.5px 1.5px -0.7px rgba(255, 255, 255, 0.46), inset -1.5px -1.5px 1.5px -0.7px rgba(255, 255, 255, 0.24), inset 0 0 22px rgba(214, 228, 244, 0.07);
    /* Fields are cut into the glass */
    --proteus-well: inset 0 0 0 1px rgba(255, 255, 255, 0.085), inset 0 2px 5px rgba(0, 0, 0, 0.28), inset -1px -1px 1px -0.4px rgba(255, 255, 255, 0.26);
    --proteus-edge: inset 1px 1px 1px -0.3px #fff, inset -1px -1px 1px -0.3px rgba(255, 255, 255, 0.75), inset 0 -6px 10px -6px rgba(90, 110, 132, 0.42), 0 2px 8px rgba(0, 0, 0, 0.3);
    --proteus-panel: 26px;
    --proteus-item: 16px;
    --proteus-field: 22px;
    --proteus-metal: linear-gradient(180deg, #f6f9fc, #ccd7e2 60%, #bac8d6);
    --proteus-pane: linear-gradient(135deg, rgba(255, 255, 255, 0.17), rgba(255, 255, 255, 0.07) 46%, rgba(255, 255, 255, 0.12));
    --proteus-ring: 0 0 0 4px rgba(200, 214, 228, 0.16);
    --proteus-back: radial-gradient(1100px 620px at 50% -8%, #1f2a37, #10151b 55%, #0a0c0f);

    /* Jellyfin's own colours */
    --jf-palette-primary-main: #c8d6e4 !important;
    --jf-palette-primary-mainChannel: 200 214 228 !important;
    --jf-palette-primary-light: #e4ebf2 !important;
    --jf-palette-primary-dark: #a9bacb !important;
    --jf-palette-primary-contrastText: rgba(0, 0, 0, 0.87) !important;
    --jf-palette-secondary-main: #dfe8f1 !important;
    --jf-palette-secondary-mainChannel: 223 232 241 !important;
    --jf-palette-secondary-contrastText: rgba(0, 0, 0, 0.87) !important;
    --jf-palette-background-default: #0c0f13 !important;
    --jf-palette-background-paper: #171c22 !important;

    /* Colours of the Scyfin server theme, for servers that use it */
    --primary-r: 200 !important;
    --primary-g: 214 !important;
    --primary-b: 228 !important;
    --secondary-accent-color: rgba(200, 214, 228, 0.16) !important;
    --primary-background-color: #0c0f13 !important;
    --secondary-background-color: rgba(255, 255, 255, 0.05) !important;
    --primary-background-transparent: rgba(38, 45, 54, 0.55) !important;
    --secondary-background-transparent: rgba(10, 12, 15, 0.6) !important;
    --tertiary-background-transparent: rgba(27, 32, 39, 0.86) !important;
}

/* Type: Geist, which comes with Proteus. The rest are Jellyfin's own fonts for other scripts. */
html, html body, html :is(.MuiTypography-root, .MuiButtonBase-root, .MuiInputBase-root, .MuiInputBase-input, .MuiFormLabel-root, .MuiFormHelperText-root, .MuiTableCell-root, .MuiChip-root, .MuiTooltip-tooltip, .MuiAlert-root) {
    font-family: Geist, "Noto Sans", "Noto Sans HK", "Noto Sans JP", "Noto Sans KR", "Noto Sans SC", "Noto Sans TC", sans-serif;
}
html[lang|="ja"], html[lang|="ja"] body {
    font-family: Geist, "Noto Sans", "Noto Sans JP", "Noto Sans HK", "Noto Sans KR", "Noto Sans SC", "Noto Sans TC", sans-serif;
}
html[lang|="ko"], html[lang|="ko"] body {
    font-family: Geist, "Noto Sans", "Noto Sans KR", "Noto Sans HK", "Noto Sans JP", "Noto Sans SC", "Noto Sans TC", sans-serif;
}
html[lang="zh-CN"], html[lang="zh-CN"] body {
    font-family: Geist, "Noto Sans", "Noto Sans SC", "Noto Sans HK", "Noto Sans JP", "Noto Sans KR", "Noto Sans TC", sans-serif;
}
html[lang="zh-TW"], html[lang="zh-TW"] body {
    font-family: Geist, "Noto Sans", "Noto Sans TC", "Noto Sans HK", "Noto Sans JP", "Noto Sans KR", "Noto Sans SC", sans-serif;
}
html :is(h1, h2, h3) {
    letter-spacing: -0.018em;
}
html :is(.osdTimeText, .osdPositionText, .osdDurationText, .nowPlayingBarCurrentTime, .headerClock) {
    font-variant-numeric: tabular-nums;
}

/* Background */
html:not([data-theme="light"]):not(.transparentDocument) .backgroundContainer:not(.withBackdrop):not(.backgroundContainer-transparent) {
    background: var(--proteus-back) !important;
}
/* Light from above, and on pages without a picture a faint blade of glass. Both are still pictures, so they cost nothing while you scroll. */
html:not([data-theme="light"]):not(.transparentDocument) .backgroundContainer:not(.backgroundContainer-transparent)::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(90vw 60vh at 50% -12vh, rgba(190, 212, 236, 0.13), transparent 70%);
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
    background: radial-gradient(90vw 60vh at 50% -12vh, rgba(163, 182, 203, 0.112), transparent 70%), rgba(12, 15, 19, 0.86);
}
html:not([data-theme="light"]):not(.transparentDocument) .backgroundContainer:not(.backgroundContainer-transparent):not(.withBackdrop)::before {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0.5;
    background: url("${edges}") calc(100% + 9vh) 22vh / auto 96vh no-repeat;
}
html.proteusLogin:not([data-theme="light"]) .backgroundContainer::before,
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
    transform: scale(1.3);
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
    border-radius: 32px;
    box-shadow: var(--proteus-thick), 0 24px 60px rgba(0, 0, 0, 0.35);
}
html:not([data-theme="light"]) #loginPage .btnForgotPassword.btnForgotPassword {
    background: none;
    box-shadow: none;
}
/* In front of the light */
.proteusLogo ~ * {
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
html:not([data-theme="light"]) .MuiAppBar-root:not(.osdHeader):has(> .MuiToolbar-root) {
    background: none !important;
    box-shadow: none !important;
}
html:not([data-theme="light"]).layout-desktop .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root {
    margin: 10px 24px 0;
    padding-inline: 14px !important;
    border-radius: 99px;
    background: linear-gradient(180deg, rgba(48, 57, 69, 0.5), rgba(24, 30, 38, 0.56));
    backdrop-filter: none;
    box-shadow: var(--proteus-thick), 0 8px 26px rgba(0, 0, 0, 0.32);
}
/* As long as the page is at its top, nothing lies behind the bar. Leaving the effect out until
   then makes long pages appear about 0.2 seconds sooner. */
html:not([data-theme="light"]).layout-desktop .MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root[data-proteus-over] {
    backdrop-filter: var(--proteus-bend, blur(var(--blur, 10px))) saturate(1.35);
}
html:not([data-theme="light"]) .MuiAppBar-root .MuiButton-root {
    border-radius: 99px;
}
html:not([data-theme="light"]) .MuiAppBar-root :is(.MuiButton-root, .MuiIconButton-root, .headerButton):hover {
    background: var(--proteus-glass-strong) !important;
    color: #fff !important;
}
html:not([data-theme="light"]) :is(.MuiMenu-paper, .MuiPopover-paper, .MuiDialog-paper, .MuiAutocomplete-paper) {
    background: var(--proteus-veil) !important;
    backdrop-filter: blur(18px) saturate(1.3);
    border-radius: var(--proteus-panel) !important;
    box-shadow: var(--proteus-thick), 0 18px 50px rgba(0, 0, 0, 0.55) !important;
}
html:not([data-theme="light"]) .MuiDrawer-paper {
    background: var(--proteus-solid) !important;
    box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.1);
}
html:not([data-theme="light"]) .MuiMenuItem-root {
    margin-inline: 6px;
    border-radius: var(--proteus-item);
}
html:not([data-theme="light"]) :is(.headerTabs, .skinHeader .headerRight, .mainDetailButtons) {
    box-shadow: var(--proteus-line);
}
html:not([data-theme="light"]) .layout-desktop .mainDrawer,
html:not([data-theme="light"]).layout-desktop .mainDrawer {
    box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.08);
}
html:not([data-theme="light"]) .mainDrawer.drawer-open,
html:not([data-theme="light"]).layout-mobile .mainDrawer {
    background: var(--proteus-solid) !important;
}
html:not([data-theme="light"]) .navMenuOption-selected {
    background: var(--proteus-glass-strong) !important;
    color: #fff !important;
    box-shadow: var(--proteus-line);
}
html:not([data-theme="light"]) .dialog:not(.dialog-fullscreen):not(.dialog-fullscreen-lowres) {
    background: var(--proteus-veil) !important;
    backdrop-filter: blur(18px) saturate(1.3);
    border-radius: var(--proteus-panel) !important;
    box-shadow: var(--proteus-thick), 0 18px 50px rgba(0, 0, 0, 0.55) !important;
}
html:not([data-theme="light"]) .dialog :is(.formDialogHeader, .formDialogFooter):not(.formDialogHeader-clear):not(.formDialogFooter-clear) {
    background: rgba(255, 255, 255, 0.04);
}
html:not([data-theme="light"]) .actionSheetMenuItem {
    border-radius: var(--proteus-item);
}
html:not([data-theme="light"]) .actionSheetMenuItem:hover,
html:not([data-theme="light"]) .MuiMenuItem-root:hover {
    background: var(--proteus-glass-strong) !important;
}
html:not([data-theme="light"]) .toastVisible {
    background: var(--proteus-solid) !important;
    box-shadow: var(--proteus-line), 0 8px 24px rgba(0, 0, 0, 0.45);
}
html:not([data-theme="light"]) .appfooter:has(.nowPlayingBar:not(.hide)) {
    box-shadow: var(--proteus-line), 0 8px 28px rgba(0, 0, 0, 0.4);
}
html:not([data-theme="light"]) :is(.detailSectionContent, .trackSelections, .detailsGroupItem) {
    box-shadow: var(--proteus-line);
}

/* Settings: each group is one panel */
html:not([data-theme="light"]) .userPreferencesPage form > .MuiStack-root > .MuiStack-root:has(> h2),
html:not([data-theme="light"]) .userPreferencesPage .settingsContainer .verticalSection:not(.verticalSection .verticalSection):not(:empty),
html:not([data-theme="light"]) .userPreferencesPage .verticalSection:has(> .listItem-border) {
    margin-bottom: 20px;
    padding: 20px 24px 14px !important;
    border-radius: var(--proteus-panel);
    background: linear-gradient(135deg, rgba(255, 255, 255, 0.055), rgba(255, 255, 255, 0.028) 50%, rgba(255, 255, 255, 0.045));
    box-shadow: var(--proteus-line);
}
html:not([data-theme="light"]) .userPreferencesPage .verticalSection:has(> .listItem-border) {
    padding: 14px 12px 12px !important;
}
html:not([data-theme="light"]) .userPreferencesPage .verticalSection:has(> .listItem-border) > .sectionTitle {
    margin: 4px 8px 10px;
}
html:not([data-theme="light"]) .listItem-border {
    border: 0 !important;
    border-radius: var(--proteus-item);
}
html:not([data-theme="light"]) .userPreferencesPage .settingsContainer {
    margin-top: 24px;
}
html:not([data-theme="light"]) .jtLockNote {
    border: 0;
    border-radius: 99px;
    background: var(--proteus-glass);
    box-shadow: var(--proteus-line);
}
html:not([data-theme="light"]) :is(.sectionTitle, .userPreferencesPage h2) {
    font-weight: 600;
    letter-spacing: -0.018em;
}

/* Light under the pointer. It spreads from where the pointer came in. */
html:not([data-theme="light"]) :is(${controls}) {
    --proteus-spot: radial-gradient(var(--proteus-glow) circle at var(--proteus-x, -300px) var(--proteus-y, 50%), rgba(255, 255, 255, 0.2), transparent);
}
html:not([data-theme="light"]) :is(${controls}):hover {
    --proteus-glow: 150px;
}

/* Buttons */
html:not([data-theme="light"]) :is(.raised, .fab, .MuiButton-contained):not(.button-submit):not(.button-delete):not(.btnPlay):not(.MuiButton-containedPrimary) {
    background: var(--proteus-spot), var(--proteus-pane);
    box-shadow: var(--proteus-line);
    color: #fff;
}
html:not([data-theme="light"]) :is(.raised, .MuiButton-contained, .MuiButton-outlined, .MuiButton-text) {
    border-radius: 99px !important;
    font-weight: 500;
    text-transform: none;
    letter-spacing: 0;
}
html:not([data-theme="light"]) .MuiButton-outlined {
    border-color: transparent !important;
    background: var(--proteus-spot), var(--proteus-pane);
    box-shadow: var(--proteus-line);
}
html:not([data-theme="light"]) :is(.button-submit, .mainDetailButtons .btnPlay, .MuiButton-containedPrimary, .MuiButtonGroup-contained .MuiButton-contained, .smart-search-btn.active) {
    background: radial-gradient(var(--proteus-glow) circle at var(--proteus-x, -300px) var(--proteus-y, 50%), #fff, transparent), var(--proteus-metal) !important;
    box-shadow: var(--proteus-edge) !important;
    color: #11151a !important;
}
/* Glass gives a little when it is pressed */
html:not([data-theme="light"]) :is(.raised, .fab, .btnPlay, .MuiButton-root, .smart-search-btn, .paper-icon-button-light):active {
    scale: 0.97;
}
html:not([data-theme="light"]) .smart-search-btn {
    padding: 0.5em 1.1em !important;
    border-radius: 99px !important;
}
html:not([data-theme="light"]) .smart-search-btn:not(.active) {
    background: var(--proteus-spot), var(--proteus-pane) !important;
    box-shadow: var(--proteus-line);
    color: #fff !important;
}
html:not([data-theme="light"]) :is(.raised, .fab, .btnPlay, .smart-search-btn, .MuiButton-root) {
    transition: --proteus-glow 0.45s cubic-bezier(0.2, 0.8, 0.2, 1), scale 0.25s cubic-bezier(0.3, 1.6, 0.6, 1), background-color 0.16s ease, color 0.16s ease;
}
html:not([data-theme="light"]) :is(.paper-icon-button-light, .listItem-border, .actionSheetMenuItem) {
    transition: scale 0.25s cubic-bezier(0.3, 1.6, 0.6, 1), background-color 0.16s ease, color 0.16s ease;
}
html:not([data-theme="light"]) :is(.emby-button, .paper-icon-button-light, .MuiButtonBase-root):focus-visible {
    outline: 2px solid rgba(200, 214, 228, 0.75);
    outline-offset: 2px;
}

/* Fields */
html:not([data-theme="light"]) :is(.emby-input, .emby-textarea, .emby-select) {
    min-height: 44px;
    padding: 0.55em 1.15em !important;
    border: 0 !important;
    border-radius: var(--proteus-field) !important;
    background: var(--proteus-spot), rgba(255, 255, 255, 0.065) !important;
    box-shadow: var(--proteus-well) !important;
    color: #f1f5f9;
    outline: none !important;
    transition: --proteus-glow 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.2s ease;
}
html:not([data-theme="light"]) :is(.emby-input, .emby-textarea, .emby-select):focus,
html:not([data-theme="light"]) :is(.MuiFilledInput-root, .MuiOutlinedInput-root).Mui-focused {
    box-shadow: inset 0 0 0 1.5px rgba(214, 226, 238, 0.72), inset 0 2px 5px rgba(0, 0, 0, 0.2), var(--proteus-ring) !important;
}
html:not([data-theme="light"]) :is(.emby-input, .emby-textarea)::placeholder {
    color: rgba(228, 235, 242, 0.45);
}
html:not([data-theme="light"]) :is(.inputLabel, .selectLabel, .textareaLabel) {
    margin: 0 0 0.45em 1.2em;
    color: rgba(228, 235, 242, 0.7) !important;
    font-size: 0.93em;
}
html:not([data-theme="light"]) :is(.inputContainer, .selectContainer, .textareaContainer) > .fieldDescription {
    padding-left: 1.3em;
}
html:not([data-theme="light"]) .selectArrowContainer {
    right: 0.85em;
    opacity: 0.7;
}
html:not([data-theme="light"]) :is(.MuiFilledInput-root, .MuiOutlinedInput-root) {
    border-radius: var(--proteus-field) !important;
    background: var(--proteus-spot), rgba(255, 255, 255, 0.065) !important;
    box-shadow: var(--proteus-well);
    transition: --proteus-glow 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.2s ease;
}
html:not([data-theme="light"]) .MuiFilledInput-root::before,
html:not([data-theme="light"]) .MuiFilledInput-root::after,
html:not([data-theme="light"]) .MuiOutlinedInput-notchedOutline {
    display: none;
}
html:not([data-theme="light"]) .MuiFilledInput-root:not(.MuiInputBase-multiline) > .MuiFilledInput-input {
    padding-inline: 20px;
    border-radius: var(--proteus-field);
    background: none !important;
}
html:not([data-theme="light"]) .MuiFilledInput-multiline {
    padding-inline: 20px;
}
html:not([data-theme="light"]) .MuiInputLabel-filled {
    margin-left: 8px;
}
html:not([data-theme="light"]) .MuiSelect-icon {
    right: 14px;
}
html:not([data-theme="light"]) .MuiFormHelperText-root {
    margin-inline: 20px;
}

/* Lists of choices: a pane of glass that comes out of its field, see proteusLists.js */
.proteusList {
    position: fixed;
    z-index: 1000000;
    box-sizing: border-box;
    padding: 7px;
    border-radius: var(--proteus-panel);
    background: var(--proteus-veil);
    backdrop-filter: blur(18px) saturate(1.3);
    box-shadow: var(--proteus-thick), 0 18px 50px rgba(0, 0, 0, 0.55);
    color: #e2e9f0;
    overflow-y: auto;
    overscroll-behavior: contain;
    user-select: none;
    transform-origin: 50% 0;
    animation: proteusListIn 0.26s cubic-bezier(0.2, 1.2, 0.4, 1);
}
.proteusList.up {
    transform-origin: 50% 100%;
}
.proteusList.leaving {
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.12s ease;
}
@keyframes proteusListIn {
    from { opacity: 0; scale: 0.96 0.86; }
}
.proteusListRow {
    position: relative;
    padding: 0.6em 1em 0.6em 2.4em;
    border-radius: calc(var(--proteus-panel) - 7px);
    cursor: pointer;
}
[dir="rtl"] > .proteusListRow {
    padding: 0.6em 2.4em 0.6em 1em;
}
.proteusListRow.marked {
    background: rgba(255, 255, 255, 0.13);
    color: #fff;
}
.proteusListRow[aria-disabled] {
    opacity: 0.4;
    cursor: default;
}
.proteusListRow[aria-selected="true"] {
    font-weight: 600;
    color: #fff;
}
.proteusListRow[aria-selected="true"]::before {
    content: "";
    position: absolute;
    inset-inline-start: 0.85em;
    top: calc(50% - 0.5em);
    width: 1em;
    height: 1em;
    background: url("${lightTick}") center / contain no-repeat;
}
.proteusListTitle {
    padding: 0.8em 1em 0.3em;
    color: rgba(228, 235, 242, 0.55);
    font-size: 0.85em;
    font-weight: 600;
}

/* Check boxes: small panes, and silver once they are checked */
html:not([data-theme="light"]) .checkboxOutline {
    border: 0 !important;
    border-radius: 0.5em !important;
    background: rgba(255, 255, 255, 0.075) !important;
    box-shadow: var(--proteus-well);
}
html:not([data-theme="light"]) .emby-checkbox:checked ~ .checkboxOutline {
    background: var(--proteus-metal) !important;
    box-shadow: var(--proteus-edge);
}
html:not([data-theme="light"]) .emby-checkbox:focus-visible ~ .checkboxOutline {
    outline: 2px solid rgba(200, 214, 228, 0.75);
    outline-offset: 2px;
}
html:not([data-theme="light"]) .checkboxIcon-checked {
    color: #11151a !important;
}
/* The plain ones in Client Settings and in add-ons */
html:not([data-theme="light"]) .dialog input[type="checkbox"]:not(.emby-checkbox) {
    appearance: none;
    flex: none;
    position: relative;
    width: 46px;
    height: 26px;
    margin: 0 12px 0 0;
    border-radius: 99px;
    vertical-align: -8px;
    background: rgba(255, 255, 255, 0.09);
    box-shadow: var(--proteus-well);
    cursor: pointer;
    transition: background-color 0.2s ease;
}
/* In settings they are switches. The knob is a drop of glass, and gets clear while it is pressed. */
html:not([data-theme="light"]) .userPreferencesPage .emby-checkbox-label {
    padding-left: 60px;
}
html:not([data-theme="light"]) .userPreferencesPage .checkboxOutline {
    top: 50%;
    width: 46px;
    height: 26px;
    margin-top: -13px;
    border-radius: 99px !important;
    overflow: visible;
    transition: background-color 0.2s ease;
}
html:not([data-theme="light"]) .userPreferencesPage .checkboxOutline > .checkboxIcon {
    display: none !important;
}
html:not([data-theme="light"]) .userPreferencesPage .checkboxOutline::after,
html:not([data-theme="light"]) .dialog input[type="checkbox"]:not(.emby-checkbox)::after,
html:not([data-theme="light"]) .userPreferencesPage .MuiCheckbox-root::after {
    content: "";
    position: absolute;
    left: 3px;
    top: 3px;
    width: 26px;
    height: 20px;
    border-radius: 99px;
    background: linear-gradient(180deg, #fff, #d3dde7);
    box-shadow: inset 1px 1px 1px -0.3px #fff, 0 1px 4px rgba(0, 0, 0, 0.45);
    transition: translate 0.32s cubic-bezier(0.3, 1.45, 0.5, 1), scale 0.25s cubic-bezier(0.3, 1.6, 0.6, 1), background-color 0.2s ease;
}
html:not([data-theme="light"]) .userPreferencesPage .emby-checkbox:checked ~ .checkboxOutline,
html:not([data-theme="light"]) .dialog input[type="checkbox"]:not(.emby-checkbox):checked,
html:not([data-theme="light"]) .userPreferencesPage .MuiCheckbox-root.Mui-checked::before {
    background: linear-gradient(180deg, #7f95ab, #a9bccf) !important;
    box-shadow: inset 0 1px 4px rgba(20, 30, 42, 0.45), inset -1px -1px 1px -0.4px rgba(255, 255, 255, 0.5);
}
html:not([data-theme="light"]) .userPreferencesPage .emby-checkbox:checked ~ .checkboxOutline::after,
html:not([data-theme="light"]) .dialog input[type="checkbox"]:not(.emby-checkbox):checked::after,
html:not([data-theme="light"]) .userPreferencesPage .MuiCheckbox-root.Mui-checked::after {
    translate: 14px;
}
html:not([data-theme="light"]) .userPreferencesPage .emby-checkbox-label:active .checkboxOutline::after,
html:not([data-theme="light"]) .dialog input[type="checkbox"]:not(.emby-checkbox):active::after,
html:not([data-theme="light"]) .userPreferencesPage .MuiCheckbox-root:active::after {
    scale: 1.18 1.3;
    background: rgba(255, 255, 255, 0.3);
    box-shadow: var(--proteus-line), 0 2px 8px rgba(0, 0, 0, 0.35);
}
html:not([data-theme="light"]) .userPreferencesPage .MuiCheckbox-root {
    width: 46px;
    height: 26px;
    margin: 8px 14px 8px 11px;
    padding: 0;
    border-radius: 99px;
}
html:not([data-theme="light"]) .userPreferencesPage .MuiCheckbox-root::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 99px;
    background: rgba(255, 255, 255, 0.09);
    box-shadow: var(--proteus-well);
}
html:not([data-theme="light"]) .userPreferencesPage .MuiCheckbox-root > svg {
    display: none;
}

/* Switches and chips of the KefinTweaks add-on. It writes its blue into each of them. */
html:not([data-theme="light"]) :is(.section-toggle-switch, .kefin-toggle-switch) {
    background: rgba(255, 255, 255, 0.09) !important;
    box-shadow: var(--proteus-well);
}
html:not([data-theme="light"]) :is(.section-toggle-switch, .kefin-toggle-switch):is([data-enabled="true"], [aria-pressed="true"]) {
    background: linear-gradient(180deg, #7f95ab, #a9bccf) !important;
}
html:not([data-theme="light"]) .kefin-chip {
    border-color: transparent !important;
    background: var(--proteus-glass) !important;
    box-shadow: var(--proteus-line);
    color: rgba(228, 235, 242, 0.7) !important;
}
html:not([data-theme="light"]) .kefin-chip:is(.hsae-active, .active, [aria-pressed="true"]) {
    background: rgba(214, 226, 238, 0.24) !important;
    color: #fff !important;
}
html:not([data-theme="light"]) .kefin-toggle-card {
    border-color: transparent !important;
    border-radius: var(--proteus-item);
    box-shadow: var(--proteus-line);
}
html:not([data-theme="light"]) .homeScreenSettingsContainer .paperList {
    border-radius: var(--proteus-item);
    background: rgba(255, 255, 255, 0.035);
    box-shadow: var(--proteus-line);
}

/* Sliders: the knob is glass, and clear while it is moved */
html:not([data-theme="light"]) .mdl-slider::-webkit-slider-thumb {
    width: 24px !important;
    height: 16px !important;
    border: 0 !important;
    border-radius: 99px !important;
    background: linear-gradient(180deg, #fff, #d3dde7) !important;
    box-shadow: inset 1px 1px 1px -0.3px #fff, 0 1px 5px rgba(0, 0, 0, 0.5) !important;
    transition: scale 0.25s cubic-bezier(0.3, 1.6, 0.6, 1), background-color 0.2s ease;
}
html:not([data-theme="light"]) .mdl-slider:active::-webkit-slider-thumb {
    scale: 1.3 1.45;
    background: rgba(255, 255, 255, 0.32) !important;
    box-shadow: var(--proteus-line), 0 3px 12px rgba(0, 0, 0, 0.4) !important;
}

/* Pictures: a thin edge of light. It gets brighter near the pointer. */
html:not([data-theme="light"]) .cardScalable {
    position: relative;
}
html:not([data-theme="light"]) .cardBox:not(.visualCardBox) > .cardScalable::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    border-radius: var(--rounded-cards, var(--jf-card-borderRadius, 12px));
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.14);
    pointer-events: none;
}
@media (hover: hover) and (pointer: fine) {
    html:not([data-theme="light"]) .cardBox:not(.visualCardBox):hover > .cardScalable::before {
        padding: 1.5px;
        box-shadow: none;
        background: radial-gradient(150px circle at var(--proteus-x, 50%) var(--proteus-y, 0%), rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.16) 70%);
        mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
    }
}

/* The logos of film companies stand for themselves, without a frame. They light up as a whole. */
html:not([data-theme="light"]) [data-card-format="Logo"] .cardBox > .cardScalable.cardScalable::before {
    display: none;
}
html:not([data-theme="light"]) [data-card-format="Logo"] .cardImageContainer {
    opacity: 0.82;
    transition: opacity 0.2s ease;
}
html:not([data-theme="light"]) [data-card-format="Logo"] .card:is(:hover, :focus-within) .cardImageContainer {
    opacity: 1;
}

/* Labels on the pictures: glass, so that they don't compete with the poster */
html:not([data-theme="light"]) .quality-overlay-container .quality-overlay-label.quality-overlay-label {
    padding: 2px 8px !important;
    border: 0 !important;
    border-radius: 99px !important;
    background: rgba(14, 18, 23, 0.72) !important;
    box-shadow: var(--proteus-hair) !important;
    color: #e4ebf2 !important;
    text-shadow: none !important;
}
html:not([data-theme="light"]) :is(.countIndicator, .playedIndicator) {
    background: var(--proteus-metal) !important;
    box-shadow: inset 0 1px 0 #fff, 0 0 0 1px rgba(0, 0, 0, 0.25) !important;
    color: #11151a !important;
}
/* While a picture loads */
html:not([data-theme="light"]) .cardScalable,
html:not([data-theme="light"]) .defaultCardBackground {
    background-color: rgba(255, 255, 255, 0.04) !important;
}
html:not([data-theme="light"]) .kefin-home-category-btn {
    color: rgba(228, 235, 242, 0.55) !important;
}
html:not([data-theme="light"]) .kefin-home-category-btn[aria-pressed="true"] {
    background: var(--proteus-glass-strong) !important;
    box-shadow: var(--proteus-line);
    color: #fff !important;
}

/* Scroll bars */
html:not([data-theme="light"]) ::-webkit-scrollbar {
    width: 10px;
    height: 10px;
    background: transparent;
}
html:not([data-theme="light"]) ::-webkit-scrollbar-track,
html:not([data-theme="light"]) ::-webkit-scrollbar-track-piece,
html:not([data-theme="light"]) ::-webkit-scrollbar-corner {
    background: transparent;
}
html:not([data-theme="light"]) ::-webkit-scrollbar-button {
    display: none;
}
html:not([data-theme="light"]) ::-webkit-scrollbar-thumb {
    border: 3px solid transparent;
    border-radius: 99px;
    background: rgba(255, 255, 255, 0.2) content-box;
}
html:not([data-theme="light"]) ::-webkit-scrollbar-thumb:hover {
    background-color: rgba(255, 255, 255, 0.36);
}

/* Player: a bar like the one at the top. It isn't blurred, because the film is not a part of the page. */
html:not([data-theme="light"]).layout-desktop .videoOsdBottom {
    padding: 60px 24px 20px !important;
    background: linear-gradient(0deg, rgba(8, 10, 13, 0.55), transparent) !important;
}
html:not([data-theme="light"]).layout-desktop .videoOsdBottom .osdControls {
    max-width: none;
    padding: 14px 22px 10px !important;
    border-radius: 30px;
    background: linear-gradient(180deg, rgba(46, 55, 66, 0.6), rgba(20, 25, 32, 0.72));
    box-shadow: var(--proteus-thick), 0 8px 26px rgba(0, 0, 0, 0.32);
}
html:not([data-theme="light"]).layout-desktop .videoOsdBottom .paper-icon-button-light:hover {
    background: var(--proteus-glass-strong) !important;
    color: #fff !important;
}
html:not([data-theme="light"]) .mdl-slider-background-flex {
    border-radius: 99px;
    overflow: hidden;
}
html:not([data-theme="light"]) .sliderBubble {
    border-radius: var(--proteus-item);
    background: var(--proteus-veil) !important;
    box-shadow: var(--proteus-line);
}
html:not([data-theme="light"]) .mdl-slider-background-lower {
    background: var(--proteus-metal) !important;
}
html:not([data-theme="light"]) .itemLinearProgress .MuiLinearProgress-bar,
html:not([data-theme="light"]) .cardImageContainer .itemProgressBarForeground {
    background: var(--proteus-metal) !important;
}
/* Server themes blur behind each of these thin bars. Nobody can see that, but the browser has to
   draw all of them again in every step while the picture behind the page changes. The name is
   there four times, because the rule of the Scyfin theme is a strong one. */
html:not([data-theme="light"]) .itemProgressBar.itemProgressBar.itemProgressBar.itemProgressBar {
    backdrop-filter: none !important;
}

/* What the system asks for */
@media (prefers-reduced-motion: reduce) {
    html:not([data-theme="light"]) :is(${controls}, .paper-icon-button-light, .checkboxOutline, .MuiCheckbox-root)::after,
    html:not([data-theme="light"]) :is(${controls}, .paper-icon-button-light, .checkboxOutline, .proteusList) {
        transition: none !important;
        animation: none !important;
        scale: none !important;
    }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
    html:not([data-theme="light"]) {
        --proteus-veil: rgba(20, 24, 30, 0.98);
        --proteus-line: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
        --proteus-thick: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
        --proteus-well: inset 0 0 0 1px rgba(255, 255, 255, 0.5);
    }
    html:not([data-theme="light"]).layout-desktop :is(.MuiAppBar-root:not(.osdHeader) > .MuiToolbar-root.MuiToolbar-root, .videoOsdBottom .osdControls) {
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

    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);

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
    const nameChooser = () => chooser.replaceSync(`
${field} { font-size: 0 !important; }
${field}::after { content: "${isOn() ? 'Proteus' : 'Legacy Jellyfin'}"; font-size: 1rem; }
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
        show([[true, 'Proteus'], [false, 'Legacy Jellyfin']].map(([on, name]) => {
            const button = row(String(on), name, '', isOn() === on ? 'check' : 'proteusNothing');
            button.addEventListener('click', () => { window.jmpInfo.settings.main.glassLook = on; });
            return button;
        }), box);
    };
    for (const name of ['mousedown', 'keydown']) document.addEventListener(name, chooseLook, true);

    // The light follows the pointer only over pictures, buttons and fields, at most once per frame.
    let target = null;
    let event = null;
    const move = () => {
        const { clientX, clientY } = event;
        event = null;
        const card = target?.matches(controls) ? target : target?.querySelector('.cardScalable');
        if (!card) return;
        const box = card.getBoundingClientRect();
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
        if (w < h || !h) return;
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
    const markBars = () => {
        for (const bar of seen) if (over !== 'proteusOver' in bar.dataset) bar.toggleAttribute('data-proteus-over', over);
    };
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
    document.addEventListener('viewshow', () => window.apiPromise.then(api => api.system.reportPage('shown')), { once: true });
    document.addEventListener('viewshow', e => {
        if (e.target.id === 'loginPage') enterLogin(e.target);
        else leaveLogin();
    });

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
        if (isOn() !== before) {
            before = isOn();
            catchUp();
        }
    });
})();
