#version 440
// Blurs the small picture of the page for the window bar
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 texel;
};
layout(binding = 1) uniform sampler2D page;

void main()
{
    vec4 color = vec4(0.0);
    float sum = 0.0;
    // Between two pixels, the graphics chip mixes both, so every second one is enough
    for (int i = -7; i <= 7; i++) {
        float w = exp(-float(i * i) * 0.055);
        for (int j = -1; j <= 1; j++) {
            float v = j == 0 ? w : w * 0.7;
            color += v * texture(page, clamp(qt_TexCoord0 + vec2(float(i) * 1.6, float(j) * 1.4) * texel, texel * 0.5, 1.0 - texel * 0.5));
            sum += v;
        }
    }
    fragColor = color / sum;
}
