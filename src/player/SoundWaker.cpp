#include "SoundWaker.h"

#include <QCoreApplication>
#include <QDebug>

#include <cstring>
#include <utility>

#ifdef HAVE_PULSE
#include <pulse/pulseaudio.h>

// Everything here happens in the thread of PulseAudio, or with its lock held
struct SoundWaker::Stream
{
  pa_threaded_mainloop* loop = nullptr;
  pa_context* context = nullptr;
  pa_stream* stream = nullptr;
  QByteArray output;
  SoundWaker* owner = nullptr;
  bool told = false;

  static void onContext(pa_context* context, void* data)
  {
    auto* self = static_cast<Stream*>(data);
    const pa_context_state_t state = pa_context_get_state(context);
    if (state == PA_CONTEXT_READY)
      self->open();
    else if (!PA_CONTEXT_IS_GOOD(state))
      self->tell();
  }

  void open()
  {
    const pa_sample_spec format{ PA_SAMPLE_S16LE, 48000, 2 };
    pa_proplist* about = pa_proplist_new();
    pa_proplist_sets(about, PA_PROP_MEDIA_NAME, "Silence that keeps the output awake");
    // Not a second entry for Proteus next to the volume of the film
    pa_proplist_sets(about, PA_PROP_MEDIA_ROLE, "event");
    stream = pa_stream_new_with_proplist(context, "silence", &format, nullptr, about);
    pa_proplist_free(about);
    if (!stream)
      return;
    pa_stream_set_state_callback(stream, onStream, this);
    pa_stream_set_write_callback(stream, onWrite, this);
    pa_stream_set_latency_update_callback(stream, onTime, this);
    // Half a second at once, so there is little to do
    const pa_buffer_attr buffer{ uint32_t(-1), uint32_t(pa_usec_to_bytes(500000, &format)), 0, uint32_t(-1), uint32_t(-1) };
    pa_stream_connect_playback(stream, output.isEmpty() ? nullptr : output.constData(), &buffer,
                               pa_stream_flags_t(PA_STREAM_AUTO_TIMING_UPDATE), nullptr, nullptr);
  }

  static void onStream(pa_stream* stream, void* data)
  {
    if (!PA_STREAM_IS_GOOD(pa_stream_get_state(stream)))
      static_cast<Stream*>(data)->tell();
  }

  static void onWrite(pa_stream* stream, size_t bytes, void*)
  {
    void* place = nullptr;
    while (bytes > 0)
    {
      size_t part = bytes;
      if (pa_stream_begin_write(stream, &place, &part) < 0 || !place || !part)
        return;
      std::memset(place, 0, part);
      pa_stream_write(stream, place, part, nullptr, 0, PA_SEEK_RELATIVE);
      bytes -= qMin(bytes, part);
    }
  }

  // The output runs once it has taken something
  static void onTime(pa_stream* stream, void* data)
  {
    auto* self = static_cast<Stream*>(data);
    const pa_timing_info* time = pa_stream_get_timing_info(stream);
    if (time && time->playing && time->read_index > 0)
      self->tell();
  }

  // Also if there is no output that could wake up: then there is nothing to wait for
  void tell()
  {
    if (told)
      return;
    told = true;
    QMetaObject::invokeMethod(owner, [owner = owner, self = this] {
      if (owner->m_stream == self)
        owner->noteAwake();
    }, Qt::QueuedConnection);
  }

  ~Stream()
  {
    if (loop)
      pa_threaded_mainloop_stop(loop);
    if (stream)
    {
      pa_stream_disconnect(stream);
      pa_stream_unref(stream);
    }
    if (context)
    {
      pa_context_disconnect(context);
      pa_context_unref(context);
    }
    if (loop)
      pa_threaded_mainloop_free(loop);
  }
};
#else
struct SoundWaker::Stream { };
#endif

/////////////////////////////////////////////////////////////////////////////////////////
SoundWaker::SoundWaker(QObject* parent) : QObject(parent)
{
  m_end.setSingleShot(true);
  m_longest.setSingleShot(true);
  connect(&m_end, &QTimer::timeout, this, &SoundWaker::sleep);
  connect(&m_longest, &QTimer::timeout, this, [this] {
    if (auto then = std::exchange(m_then, nullptr))
      then();
  });
}

/////////////////////////////////////////////////////////////////////////////////////////
SoundWaker::~SoundWaker()
{
  forget();
  close();
}

/////////////////////////////////////////////////////////////////////////////////////////
void SoundWaker::setDevice(const QString& device)
{
  const bool automatic = device.isEmpty() || device == "auto" || device == "pulse";
  const QString output = automatic ? QString() : device.section('/', 1);
  // A device that belongs to mpv alone can't be opened twice
  const bool usable = automatic || device.startsWith("pulse/");
  if (output == m_output && usable == m_usable)
    return;
  m_output = output;
  m_usable = usable;
  close();
}

/////////////////////////////////////////////////////////////////////////////////////////
void SoundWaker::wake(int milliseconds)
{
#ifdef HAVE_PULSE
  if (!m_usable)
    return;
  if (!m_end.isActive() || m_end.remainingTime() < milliseconds)
    m_end.start(milliseconds);
  if (m_stream)
    return;

  m_stream = new Stream;
  m_stream->owner = this;
  m_stream->output = m_output.toUtf8();
  m_stream->loop = pa_threaded_mainloop_new();
  if (m_stream->loop)
    m_stream->context = pa_context_new(pa_threaded_mainloop_get_api(m_stream->loop), qPrintable(QCoreApplication::applicationName()));
  if (m_stream->context)
  {
    pa_context_set_state_callback(m_stream->context, &Stream::onContext, m_stream);
    if (pa_context_connect(m_stream->context, nullptr, PA_CONTEXT_NOAUTOSPAWN, nullptr) >= 0
        && pa_threaded_mainloop_start(m_stream->loop) >= 0)
      return;
  }
  qInfo() << "No sound server that can be kept awake";
  m_usable = false;
  close();
#else
  Q_UNUSED(milliseconds);
#endif
}

/////////////////////////////////////////////////////////////////////////////////////////
void SoundWaker::sleep()
{
  m_end.stop();
  close();
}

/////////////////////////////////////////////////////////////////////////////////////////
void SoundWaker::sleepAfter(int milliseconds)
{
  if (m_stream)
    m_end.start(milliseconds);
}

/////////////////////////////////////////////////////////////////////////////////////////
void SoundWaker::whenAwake(int longest, const std::function<void()>& then)
{
  if (m_awake || !m_stream)
  {
    then();
    return;
  }
  // Only the newest one counts, but nobody is left waiting
  if (auto before = std::exchange(m_then, nullptr))
    before();
  m_then = then;
  m_longest.start(longest);
}

/////////////////////////////////////////////////////////////////////////////////////////
void SoundWaker::noteAwake()
{
  m_awake = true;
  m_longest.stop();
  if (auto then = std::exchange(m_then, nullptr))
    then();
}

/////////////////////////////////////////////////////////////////////////////////////////
void SoundWaker::close()
{
  delete std::exchange(m_stream, nullptr);
  m_awake = false;
  m_longest.stop();
  if (auto then = std::exchange(m_then, nullptr))
    then();
}
