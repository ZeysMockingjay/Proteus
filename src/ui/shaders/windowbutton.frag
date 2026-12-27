#version 440
// A small round piece of glass, like the buttons of the page: light bends at its rim, so two
// opposite corners shine.
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    float over;         // 0 to 1 while the pointer is on it
    float down;
    float lightPage;
    float pixels;
    float size;
    vec2 pointer;
};

void main()
{
    vec2 p = (qt_TexCoord0 - 0.5) * size;
    float r = size * 0.5 - 1.0;
    float far = length(p);
    float inside = clamp((r - far) * pixels + 0.5, 0.0, 1.0);
    vec2 n = p / max(far, 0.001);

    float line = 1.0 - smoothstep(0.0, 1.25, r - far);
    float side = dot(n, normalize(vec2(-1.0, -1.25)));
    float shine = line * (0.12 + 0.5 * pow(max(side, 0.0), 2.4) + 0.27 * pow(max(-side, 0.0), 3.0));
    float body = mix(0.075, 0.03, qt_TexCoord0.y) + 0.12 * over + 0.07 * down;
    float light = exp(-dot(p - pointer, p - pointer) / (size * size * 0.16)) * over * 0.2;
    float dome = pow(clamp(far / r, 0.0, 1.0), 5.0) * 0.05;

    float a = clamp(shine * (1.0 + 0.5 * over) + body + light + dome, 0.0, 0.95) * inside;
    // Below the glass it is a little darker
    float shade = (1.0 - inside) * exp(-max(far - r, 0.0) * 1.2) * 0.2;
    vec3 color = mix(vec3(0.93, 0.965, 1.0), vec3(0.12, 0.15, 0.2), lightPage);
    fragColor = vec4(color * a, a + shade) * qt_Opacity;
}
