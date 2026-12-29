#version 440
// The ground of the start screen in the theme "Proteus Lens": deep blue-black that is a little lighter
// around the logo, and the two rings of the lens. They can only be seen where they catch the light.
// (The pages draw the same with style sheets, see native/proteusLens.js.)
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    float power;        // of the rings
    vec2 area;          // size of the window
    vec2 middle;        // of the rings
    float wide;         // across the outer ring
    float fine;         // size of a real pixel
    float below;        // 1: the outer ring also has a lower half
};

// Light on a ring: a flat ellipse on its upper or lower edge that fades out to all sides
float glint(vec2 at, float radius, float side, vec2 reach)
{
    return max(0.0, 1.0 - length((at - vec2(0.0, side * radius)) / (reach * radius * 2.0)));
}
float line(vec2 at, float radius)
{
    return clamp((0.75 + 0.5 * fine - abs(length(at) - radius + 0.75)) / fine, 0.0, 1.0);
}

void main()
{
    vec2 place = qt_TexCoord0 * area;
    vec2 far = (place - area * vec2(0.5, 0.46)) / (max(area.x, area.y) * vec2(0.6, 0.44));
    float t = length(far);
    vec3 color = mix(vec3(18.0, 27.0, 37.0), vec3(11.0, 16.0, 22.0), clamp(t / 0.56, 0.0, 1.0));
    color = mix(color, vec3(7.0, 10.0, 14.0), clamp((t - 0.56) / 0.44, 0.0, 1.0)) / 255.0;

    vec2 at = place - middle;
    float outer = wide * 0.5, inner = wide * 0.33;
    float light = line(at, inner) * max(0.93 * glint(at, inner, -1.0, vec2(0.62, 0.32)), 0.34 * glint(at, inner, 1.0, vec2(0.54, 0.26)))
                + line(at, outer) * max(0.36 * glint(at, outer, -1.0, vec2(0.54, 0.26)), below * 0.85 * glint(at, outer, 1.0, vec2(0.62, 0.30)));
    color = mix(color, vec3(0.96, 0.98, 1.0), clamp(light * power, 0.0, 1.0));

    // Fine grain, so that such dark colours have no steps
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    fragColor = vec4(color + grain / 255.0, 1.0) * qt_Opacity;
}
