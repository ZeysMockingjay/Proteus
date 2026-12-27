#version 440
layout(location = 0) in vec4 position;
layout(location = 1) in vec2 distance;
layout(location = 0) out vec2 away;
layout(std140, binding = 0) uniform buf {
    mat4 matrix;
    float radius;
    float pixels;
};
void main()
{
    away = distance;
    gl_Position = matrix * position;
}
