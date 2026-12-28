#version 440
// The ground of a button in the window bar: nothing until the pointer comes, then a small pane with
// a thin line around it.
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
};

void main()
{
    vec2 p = abs((qt_TexCoord0 - 0.5) * size);
    const float radius = 7.0;
    vec2 q = p - (size * 0.5 - 0.5 - radius);
    float far = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;     // less than 0 inside
    float inside = clamp(0.5 - far * pixels, 0.0, 1.0);
    float line = inside * clamp(1.5 + far * pixels, 0.0, 1.0);

    float a = (0.085 + 0.06 * down) * inside + 0.05 * line;
    vec3 color = mix(vec3(0.94, 0.97, 1.0), vec3(0.12, 0.15, 0.2), lightPage);
    fragColor = vec4(color * a, a) * over * qt_Opacity;
}
