#include "MpvLibrary.h"

#ifdef MPV_IN_BACKGROUND

#include <cstdio>
#include <cstdlib>
#include <dlfcn.h>
#include <mpv/client.h>
#include <mpv/render.h>

///////////////////////////////////////////////////////////////////////////////////////////////////
static void* library()
{
  // Whoever comes while another thread is loading it, waits here
  static void* const handle = []
  {
    void* loaded = dlopen("libmpv.so.2", RTLD_NOW | RTLD_LOCAL);
    if (!loaded)
    {
      fprintf(stderr, "Proteus cannot play anything without libmpv: %s\n", dlerror());
      abort();
    }
    return loaded;
  }();
  return handle;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
static void* function(const char* name)
{
  void* found = dlsym(library(), name);
  if (!found)
  {
    fprintf(stderr, "This libmpv doesn't fit to Proteus: %s\n", dlerror());
    abort();
  }
  return found;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void MpvLibrary::load()
{
  library();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
// All functions of libmpv that Proteus and MpvQt use. If one is missing here, linking fails.
#define PASS(result, name, parameters, arguments)                              \
  result name parameters                                                       \
  {                                                                            \
    static const auto real = reinterpret_cast<decltype(&name)>(function(#name)); \
    return real arguments;                                                     \
  }

extern "C"
{
PASS(int, mpv_command_async, (mpv_handle* ctx, uint64_t reply_userdata, const char** args), (ctx, reply_userdata, args))
PASS(int, mpv_command_node, (mpv_handle* ctx, mpv_node* args, mpv_node* result), (ctx, args, result))
PASS(int, mpv_command_node_async, (mpv_handle* ctx, uint64_t reply_userdata, mpv_node* args), (ctx, reply_userdata, args))
PASS(int, mpv_command_string, (mpv_handle* ctx, const char* args), (ctx, args))
PASS(mpv_handle*, mpv_create, (), ())
PASS(const char*, mpv_error_string, (int error), (error))
PASS(void, mpv_free, (void* data), (data))
PASS(void, mpv_free_node_contents, (mpv_node* node), (node))
PASS(int, mpv_get_property, (mpv_handle* ctx, const char* name, mpv_format format, void* data), (ctx, name, format, data))
PASS(int, mpv_get_property_async, (mpv_handle* ctx, uint64_t reply_userdata, const char* name, mpv_format format), (ctx, reply_userdata, name, format))
PASS(char*, mpv_get_property_osd_string, (mpv_handle* ctx, const char* name), (ctx, name))
PASS(int, mpv_hook_add, (mpv_handle* ctx, uint64_t reply_userdata, const char* name, int priority), (ctx, reply_userdata, name, priority))
PASS(int, mpv_hook_continue, (mpv_handle* ctx, uint64_t id), (ctx, id))
PASS(int, mpv_initialize, (mpv_handle* ctx), (ctx))
PASS(int, mpv_observe_property, (mpv_handle* ctx, uint64_t reply_userdata, const char* name, mpv_format format), (ctx, reply_userdata, name, format))
PASS(int, mpv_request_log_messages, (mpv_handle* ctx, const char* min_level), (ctx, min_level))
PASS(int, mpv_set_option_string, (mpv_handle* ctx, const char* name, const char* data), (ctx, name, data))
PASS(int, mpv_set_property, (mpv_handle* ctx, const char* name, mpv_format format, void* data), (ctx, name, format, data))
PASS(int, mpv_set_property_async, (mpv_handle* ctx, uint64_t reply_userdata, const char* name, mpv_format format, void* data), (ctx, reply_userdata, name, format, data))
PASS(void, mpv_set_wakeup_callback, (mpv_handle* ctx, void (*callback)(void*), void* data), (ctx, callback, data))
PASS(void, mpv_terminate_destroy, (mpv_handle* ctx), (ctx))
PASS(int, mpv_unobserve_property, (mpv_handle* ctx, uint64_t reply_userdata), (ctx, reply_userdata))
PASS(mpv_event*, mpv_wait_event, (mpv_handle* ctx, double timeout), (ctx, timeout))
PASS(int, mpv_render_context_create, (mpv_render_context** res, mpv_handle* mpv, mpv_render_param* params), (res, mpv, params))
PASS(void, mpv_render_context_free, (mpv_render_context* ctx), (ctx))
PASS(int, mpv_render_context_render, (mpv_render_context* ctx, mpv_render_param* params), (ctx, params))
PASS(void, mpv_render_context_set_update_callback, (mpv_render_context* ctx, mpv_render_update_fn callback, void* data), (ctx, callback, data))
}

#endif
