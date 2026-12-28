#version 440
// The light behind the logo on the start screen: a sheet with pictures for 5 x 7 places of the lamp
// (see proteus/light.mjs). Between them, the four closest ones are blended.
layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    float power;
    vec2 lean;          // -1 to 1
};
layout(binding = 1) uniform sampler2D sheet;

const vec2 CELLS = vec2(5.0, 7.0);

float cell(vec2 place)
{
    // The border of the pictures is black, so nothing of the next one gets in
    return texture(sheet, (place + clamp(qt_TexCoord0, 0.002, 0.998)) / CELLS).r;
}

void main()
{
    vec2 at = (clamp(lean, -1.0, 1.0) + 1.0) * 0.5 * (CELLS - 1.0);
    vec2 first = min(floor(at), CELLS - 2.0);
    vec2 share = at - first;
    float light = mix(mix(cell(first), cell(first + vec2(1.0, 0.0)), share.x),
                      mix(cell(first + vec2(0.0, 1.0)), cell(first + vec2(1.0, 1.0)), share.x), share.y);
    // Silver, a little cooler where it is dark. Without opacity, it is added to what lies below.
    vec3 color = mix(vec3(0.86, 0.94, 1.03), vec3(1.0), light);
    fragColor = vec4(color * light * power * qt_Opacity, 0.0);
}
