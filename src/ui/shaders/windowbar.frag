#version 440
// The glass of the window bar. It mirrors the page right below it, more and more blurred towards
// the top, so the bar always has the colours of the page and no edge can be seen between them.
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    float glow;         // Light at the pointer
    float lightPage;
    float strength;     // 0 while there is no page yet
    vec2 size;
    vec2 pointer;
    vec2 inset;         // Round corners of the window, left out by the light at the rim
};
layout(binding = 1) uniform sampler2D page;     // A small picture of the top of the page
layout(binding = 2) uniform sampler2D blurred;

vec3 sharpen(vec3 c, float amount) { return mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, amount); }

void main()
{
    vec2 p = qt_TexCoord0 * size;
    float up = (size.y - p.y) / size.y;                     // 0 at the page, 1 at the top

    // Thick glass: close to its lower rim, light is bent the most
    float bent = up * (1.7 - 0.7 * up);
    vec3 clear = vec3(0.0), soft = vec3(0.0);
    float x = qt_TexCoord0.x;
    for (int i = -2; i <= 2; i++) {
        float w = i == 0 ? 0.3 : abs(i) == 1 ? 0.23 : 0.12;
        clear += w * texture(page, vec2(x + float(i) * 3.0 / size.x, clamp(bent * 0.7 + float(i) * 0.03, 0.06, 0.94))).rgb;
        soft += w * texture(blurred, vec2(x + float(i) * 9.0 / size.x, clamp(0.25 + bent * 0.45 + float(i) * 0.1, 0.06, 0.94))).rgb;
    }
    vec3 seen = mix(clear, soft, smoothstep(0.0, 0.42, up));
    seen = sharpen(seen, 1.0 + 0.3 * smoothstep(0.0, 0.6, up));

    vec3 dark = mix(vec3(0.075, 0.094, 0.122), vec3(0.188, 0.224, 0.271), up);
    vec3 veil = mix(dark, vec3(0.93, 0.95, 0.97), lightPage);
    vec3 color = mix(seen, veil, 0.44 * smoothstep(-0.12, 0.85, up));

    // Light from above, a thin line at the rim, and what the pointer lights up
    float away = p.x - pointer.x;
    float near = exp(-away * away / 16200.0) * glow;
    float shine = 0.05 * up * up + near * 0.085 * smoothstep(0.0, 0.75, up);
    float rim = 1.0 - smoothstep(0.6, 1.5, p.y);
    rim *= smoothstep(inset.x, inset.x + 46.0, p.x) * smoothstep(inset.x, inset.x + 46.0, size.x - p.x);
    float corners = exp(-p.x / 260.0) + 0.55 * exp(-(size.x - p.x) / 260.0);
    shine += rim * (0.1 + 0.26 * corners + near * 0.5);
    color += vec3(0.88, 0.94, 1.0) * shine * mix(1.0, 0.35, lightPage);

    // Hides the steps between similar dark colours
    color += (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    fragColor = vec4(color, 1.0) * strength * qt_Opacity;
}
