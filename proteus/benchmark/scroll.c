// Measures how a page really moves on the screen. See scroll.py, which builds and uses this.
//
//   gcc -O2 -shared -fPIC scroll.c -o scroll.so
//
// Loaded into an app (LD_PRELOAD), it keeps three narrow columns of each picture of the window
// just before that goes to the screen, together with the time. Afterwards, moves() compares each
// picture with the one before it and finds out how far the page has moved.
#define _GNU_SOURCE
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <EGL/egl.h>
#include <GLES3/gl3.h>

#define COLUMNS 3
#define THICK 4                 // Pixels
#define TALLEST 4000
#define LATER 4                 // Pictures after which the columns are read, so that nothing has to wait

static const float PLACES[COLUMNS] = {0.13f, 0.45f, 0.77f};
typedef struct { double time; int height; } Head;

#define GL(name) static __typeof__(name) *p_##name
GL(glGenBuffers); GL(glBindBuffer); GL(glBufferData); GL(glReadPixels); GL(glMapBufferRange); GL(glUnmapBuffer);
GL(glGetIntegerv); GL(glBindFramebuffer); GL(glPixelStorei);

static void keep(EGLDisplay display, EGLSurface surface)
{
    static struct { GLuint buffer; Head head; } kept[LATER];
    static unsigned count;
    static FILE *out;
    static EGLContext own;
    static unsigned char column[COLUMNS * TALLEST];
    __typeof__(eglGetCurrentContext) *current = dlsym(RTLD_DEFAULT, "eglGetCurrentContext");
    __typeof__(eglQuerySurface) *query = dlsym(RTLD_DEFAULT, "eglQuerySurface");

    if (!out) {
        const char *path = getenv("SCROLL_OUT");
        if (!path || !(out = fopen(path, "wb"))) return;
        own = current();
        __typeof__(eglGetProcAddress) *find = dlsym(RTLD_DEFAULT, "eglGetProcAddress");
#define FIND(name) p_##name = (void *)find(#name)
        FIND(glGenBuffers); FIND(glBindBuffer); FIND(glBufferData); FIND(glReadPixels); FIND(glMapBufferRange); FIND(glUnmapBuffer);
        FIND(glGetIntegerv); FIND(glBindFramebuffer); FIND(glPixelStorei);
    }
    EGLint width = 0, height = 0;
    query(display, surface, EGL_WIDTH, &width);
    query(display, surface, EGL_HEIGHT, &height);
    if (current() != own || width < 600 || height < 400 || height > TALLEST) return;

    GLint buffer, frame, alignment;
    p_glGetIntegerv(GL_PIXEL_PACK_BUFFER_BINDING, &buffer);
    p_glGetIntegerv(GL_READ_FRAMEBUFFER_BINDING, &frame);
    p_glGetIntegerv(GL_PACK_ALIGNMENT, &alignment);
    p_glPixelStorei(GL_PACK_ALIGNMENT, 4);
    p_glBindFramebuffer(GL_READ_FRAMEBUFFER, 0);

    const int i = count % LATER;
    if (!kept[i].buffer) p_glGenBuffers(1, &kept[i].buffer);
    p_glBindBuffer(GL_PIXEL_PACK_BUFFER, kept[i].buffer);
    if (count >= LATER) {
        const int h = kept[i].head.height;
        const unsigned char *pixels = p_glMapBufferRange(GL_PIXEL_PACK_BUFFER, 0, (GLsizeiptr)COLUMNS * h * THICK * 4, GL_MAP_READ_BIT);
        if (pixels) {
            for (int c = 0; c < COLUMNS; c++) for (int y = 0; y < h; y++) {
                const unsigned char *p = pixels + (size_t)(c * h + h - 1 - y) * THICK * 4;
                unsigned sum = 0;
                for (int x = 0; x < THICK; x++) sum += p[x * 4] + 2 * p[x * 4 + 1] + p[x * 4 + 2];
                column[c * h + y] = sum / (4 * THICK);
            }
            fwrite(&kept[i].head, sizeof(Head), 1, out);
            fwrite(column, 1, (size_t)COLUMNS * h, out);
            fflush(out);
            p_glUnmapBuffer(GL_PIXEL_PACK_BUFFER);
        }
    }
    if (kept[i].head.height != height)
        p_glBufferData(GL_PIXEL_PACK_BUFFER, (GLsizeiptr)COLUMNS * height * THICK * 4, NULL, GL_STREAM_READ);
    for (int c = 0; c < COLUMNS; c++)
        p_glReadPixels((int)(width * PLACES[c]), 0, THICK, height, GL_RGBA, GL_UNSIGNED_BYTE, (void *)((size_t)c * height * THICK * 4));
    struct timespec now;
    clock_gettime(CLOCK_MONOTONIC, &now);
    kept[i].head.time = now.tv_sec + now.tv_nsec / 1e9;
    kept[i].head.height = height;
    count++;

    p_glBindBuffer(GL_PIXEL_PACK_BUFFER, buffer);
    p_glBindFramebuffer(GL_READ_FRAMEBUFFER, frame);
    p_glPixelStorei(GL_PACK_ALIGNMENT, alignment);
}

EGLBoolean eglSwapBuffers(EGLDisplay display, EGLSurface surface)
{
    static __typeof__(eglSwapBuffers) *real;
    if (!real) real = dlsym(RTLD_NEXT, "eglSwapBuffers");
    keep(display, surface);
    return real(display, surface);
}

// Writes the time of each picture and how far the page has moved up in it, in pixels. The bar at
// the top of the page stays where it is, so the first "top" lines don't count.
int moves(const char *in, const char *out, int top)
{
    static unsigned char now[COLUMNS * TALLEST], before[COLUMNS * TALLEST];
    FILE *from = fopen(in, "rb"), *to = fopen(out, "w");
    if (!from || !to) return -1;
    Head head;
    int last = 0, count = 0;
    while (fread(&head, sizeof head, 1, from) == 1 && head.height > 0 && head.height <= TALLEST) {
        const int h = head.height;
        if (fread(now, 1, (size_t)COLUMNS * h, from) != (size_t)COLUMNS * h) break;
        if (last == h) {
            int best = 0;
            double least = 1e18, still = 0;
            for (int k = 0; k <= 2 * 420; k++) {
                const int way = (k + 1) / 2 * (k & 1 ? 1 : -1);
                const int first = top + (way < 0 ? -way : 0), end = h - 10 - (way > 0 ? way : 0);
                if (end - first < 200) continue;
                long sum = 0;
                for (int c = 0; c < COLUMNS; c++) for (int y = first; y < end; y++) sum += abs(now[c * h + y] - before[c * h + y + way]);
                const double error = (double)sum / (end - first);
                if (k == 0) still = error;
                // Something may also change in a page that stands still
                if (k == 0 || (error < least && error < still * 0.72)) { least = error; best = way; }
            }
            fprintf(to, "%.6f %d\n", head.time, best);
            count++;
        }
        memcpy(before, now, (size_t)COLUMNS * h);
        last = h;
    }
    fclose(from);
    fclose(to);
    return count;
}
