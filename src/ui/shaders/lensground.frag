#version 440
// The ground of the start screen in the theme "Proteus Lens": deep blue-black that is a little lighter
// around the logo. (The pages draw the same with style sheets, see native/proteusLens.js.)
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 area;          // size of the window
};

void main()
{
    vec2 far = (qt_TexCoord0 - vec2(0.5, 0.46)) * area / (max(area.x, area.y) * vec2(0.6, 0.44));
    float t = length(far);
    vec3 color = mix(vec3(18.0, 27.0, 37.0), vec3(11.0, 16.0, 22.0), clamp(t / 0.56, 0.0, 1.0));
    color = mix(color, vec3(7.0, 10.0, 14.0), clamp((t - 0.56) / 0.44, 0.0, 1.0)) / 255.0;

    // Fine grain, so that such dark colours have no steps
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    fragColor = vec4(color + grain / 255.0, 1.0) * qt_Opacity;
}
