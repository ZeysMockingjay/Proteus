#ifndef OPENGLDETECT_H
#define OPENGLDETECT_H

#include <QString>

// platform: value of the --platform option, may be empty
void detectOpenGLEarly(const QString& platform);
void detectOpenGLLate();

#endif // OPENGLDETECT_H
