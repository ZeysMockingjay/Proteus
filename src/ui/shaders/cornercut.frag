#version 440
layout(location = 0) in vec2 away;
layout(location = 0) out vec4 color;
layout(std140, binding = 0) uniform buf {
    mat4 matrix;
    float radius;
    float pixels;
};
void main()
{
    // How much of this pixel lies outside of the round corner
    color = vec4(clamp((length(away) - radius) * pixels + 0.5, 0.0, 1.0));
}
