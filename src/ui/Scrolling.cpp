#include "Scrolling.h"

#include <QCoreApplication>
#include <QGuiApplication>
#include <QScreen>
#include <chrono>
#include <cmath>
#include <utility>

#include "player/PlayerComponent.h"

#ifdef PROTEUS_FRAME
#include <qguiapplication_platform.h>
#include <wayland-client.h>
#include "pointer-gestures-client.h"
#endif

namespace
{
// One step of a wheel is 60 pixels in Qt WebEngine and about 100 in other browsers
constexpr double WHEEL = 1.7;
// The speed falls to a third in this time (seconds)
constexpr double GLIDE = 0.32;
constexpr double WHEEL_GLIDE = 0.048;
constexpr qint64 WINDOW = 90;         // Milliseconds that count for the speed
constexpr double SLOWEST = 260;       // Steps a second to start gliding. 2 steps are 1 pixel.
constexpr double STANDSTILL = 30;
constexpr double FASTEST = 16000;

// The clock that the browser goes by
double now()
{
  using namespace std::chrono;
  return duration_cast<microseconds>(steady_clock::now().time_since_epoch()).count() / 1000.0;
}

// Milliseconds. The place is taken from between two reports if possible. Otherwise, the movement
// is assumed to go on for a moment.
constexpr double BEHIND = 3;
constexpr double AHEAD = 14;
constexpr double PICTURE = 16.666;    // Milliseconds from one picture of the browser to the next
constexpr double LEAD = 5;            // A movement needs up to that long to get to the browser
constexpr double AFTER = 1.5;         // That long after a picture of the window, the browser has begun the next one
constexpr int STOCK = 50;             // Milliseconds. If a picture waits longer, the window is not visible.
constexpr int REST = 120;             // Milliseconds after which the page counts as standing still
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void Finger::begin()
{
  m_reports.clear();
  m_place = m_sent = QPointF();
}

void Finger::add(double time, double arrived, const QPointF& delta)
{
  // Reports can arrive late, but never early
  const double offset = arrived - time;
  m_offset = m_reports.isEmpty() ? offset : std::min(offset, m_offset + 0.05);
  m_place += delta;
  if (!m_reports.isEmpty() && time <= m_reports.last().time)
    m_reports.last().place = m_place;
  else
    m_reports.append({time, m_place});
  while (m_reports.size() > 12)
    m_reports.removeFirst();
}

QPoint Finger::advance(double moment)
{
  if (m_reports.isEmpty())
    return QPoint();
  const double time = moment - m_offset - BEHIND;
  QPointF place = m_place;
  const qsizetype last = m_reports.size() - 1;
  if (last > 0 && time < m_reports[last].time)
  {
    qsizetype i = last;
    while (i > 1 && m_reports[i - 1].time > time)
      i--;
    const Report &a = m_reports[i - 1], &b = m_reports[i];
    place = a.place + (b.place - a.place) * std::max(0.0, time - a.time) / (b.time - a.time);
  }
  else if (last > 0)
  {
    // Three reports are steadier than two. A finger that rested before has no speed yet.
    const Report& b = m_reports[last];
    qsizetype i = last - 1;
    while (i > 0 && last - i < 3 && b.time - m_reports[i - 1].time < 45)
      i--;
    const double part = b.time - m_reports[i].time;
    if (part < 45)
      place += (b.place - m_reports[i].place) / part * std::min({time - b.time, AHEAD, 1.5 * part / (last - i)});
  }

  // Never back, unless the finger goes back
  const QPointF way = m_place - (last > 0 ? m_reports[std::max<qsizetype>(0, last - 2)].place : QPointF());
  QPointF delta = place - m_sent;
  if (delta.x() * way.x() < 0)
    delta.setX(0);
  if (delta.y() * way.y() < 0)
    delta.setY(0);
  const QPoint steps(std::trunc(delta.x()), std::trunc(delta.y()));
  m_sent += steps;
  return steps;
}

double Finger::end() const
{
  return m_reports.isEmpty() ? 0 : m_reports.last().time + m_offset + BEHIND;
}

QPointF Finger::finish()
{
  const QPointF rest = m_place - m_sent;
  begin();
  return rest;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void Momentum::begin()
{
  m_samples.clear();
  m_speed = m_remainder = QPointF();
  m_time = GLIDE;
}

void Momentum::add(qint64 time, const QPointF& delta)
{
  m_samples.append({time, delta});
  while (m_samples.size() > 1 && time - m_samples.first().time > WINDOW)
    m_samples.removeFirst();
}

bool Momentum::release(qint64 time)
{
  m_speed = m_remainder = QPointF();
  m_time = GLIDE;
  while (!m_samples.isEmpty() && time - m_samples.first().time > WINDOW)
    m_samples.removeFirst();
  // Fingers that rested before they were lifted do not throw the page
  if (m_samples.size() < 3 || time - m_samples.last().time > 50)
    return false;

  // The first movement happened before the time that is measured
  QPointF way;
  for (qsizetype i = 1; i < m_samples.size(); i++)
    way += m_samples[i].delta;
  const double seconds = (m_samples.last().time - m_samples.first().time) / 1000.0;
  if (seconds < 0.012)
    return false;
  m_speed = way / seconds;

  // Fingers are never moved exactly straight
  if (std::abs(m_speed.x()) < std::abs(m_speed.y()) * 0.4)
    m_speed.setX(0);
  else if (std::abs(m_speed.y()) < std::abs(m_speed.x()) * 0.4)
    m_speed.setY(0);
  const double length = std::hypot(m_speed.x(), m_speed.y());
  if (length > FASTEST)
    m_speed *= FASTEST / length;
  return length > SLOWEST;
}

QPoint Momentum::advance(double seconds)
{
  const double left = std::exp(-seconds / m_time);
  m_remainder += m_speed * m_time * (1 - left);
  m_speed *= left;
  const QPoint steps(std::trunc(m_remainder.x()), std::trunc(m_remainder.y()));
  m_remainder -= steps;
  return steps;
}

bool Momentum::isOver() const
{
  return std::hypot(m_speed.x(), m_speed.y()) < (m_time == GLIDE ? STANDSTILL : 1 / m_time);
}

QPoint Momentum::finish()
{
  const QPoint steps = (m_remainder + m_speed * m_time).toPoint();
  m_speed = m_remainder = QPointF();
  return steps;
}

void Momentum::push(const QPointF& way)
{
  QPointF rest = m_time == WHEEL_GLIDE ? m_remainder + m_speed * m_time : QPointF();
  if (rest.x() * way.x() < 0)
    rest.setX(0);
  if (rest.y() * way.y() < 0)
    rest.setY(0);
  m_time = WHEEL_GLIDE;
  m_remainder = QPointF();
  m_speed = (rest + way) / m_time;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
Scrolling::Scrolling(QQuickWindow* window) : QObject(window), m_length(PICTURE), m_lead(LEAD), m_window(window)
{
  m_clock.start();
  m_next.setSingleShot(true);
  m_next.setTimerType(Qt::PreciseTimer);
  connect(&m_next, &QTimer::timeout, this, &Scrolling::movePage);
  m_wake.setSingleShot(true);
  m_wake.setInterval(REST);
  connect(&m_wake, &QTimer::timeout, this, &Scrolling::wake);

  const auto askAgain = [this] {
    m_noPicture.stop();
    if (std::exchange(m_wantsPicture, false))
      m_window->requestUpdate();
  };
  connect(window, &QQuickWindow::afterSynchronizing, this, [this] { m_prepared = now(); }, Qt::DirectConnection);
  connect(window, &QQuickWindow::frameSwapped, this, [this] { m_prepared = 0; m_swapped = now(); }, Qt::DirectConnection);
  connect(window, &QQuickWindow::frameSwapped, this, askAgain, Qt::QueuedConnection);
  // A hidden window does not show its picture
  m_noPicture.setSingleShot(true);
  m_noPicture.setInterval(STOCK);
  connect(&m_noPicture, &QTimer::timeout, this, askAgain);
}

void Scrolling::followWindow()
{
  m_follows = true;
  measureScreen();
  connect(m_window, &QWindow::screenChanged, this, &Scrolling::measureScreen);
}

void Scrolling::measureScreen()
{
  QScreen* screen = m_window->screen();
  const double rate = screen ? screen->refreshRate() : 0;
  m_length = rate > 20 && rate < 1000 ? 1000 / rate : PICTURE;
  m_lead = std::min(LEAD, m_length * 0.7);
  if (screen)
    connect(screen, &QScreen::refreshRateChanged, this, &Scrolling::measureScreen, Qt::UniqueConnection);
}

bool Scrolling::isPictureInStock() const
{
  const double since = m_prepared;
  return since > 0 && now() - since < STOCK;
}

void Scrolling::setPage(QQuickItem* page)
{
  m_page = page;
  if (page && page->metaObject()->indexOfSignal("scrollPositionChanged(QPointF)") >= 0)
    connect(page, SIGNAL(scrollPositionChanged(QPointF)), this, SLOT(pageMoved()));
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void Scrolling::pageMoved()
{
  // Only if it was the wheel or the touchpad. Lists inside of the page do not get here, so a
  // menu that closes when the pointer leaves it can still be scrolled.
  if (m_sent.isValid() && m_sent.elapsed() < 250)
    rest();
}

// And not on the window bar or an edge of the window
bool Scrolling::isOnPage() const
{
  return m_page && m_page->contains(m_page->mapFromScene(m_place));
}

void Scrolling::rest()
{
  if (!m_resting)
  {
    if (QGuiApplication::mouseButtons() != Qt::NoButton || !isOnPage())
      return;
    m_resting = true;
    QEvent leave(QEvent::Leave);
    m_sending = true;
    QCoreApplication::sendEvent(m_window, &leave);
    m_sending = false;
  }
  m_wake.start();
}

void Scrolling::wake()
{
  m_wake.stop();
  if (!m_resting)
    return;
  m_resting = false;
  // The page only listens to a movement, not to the pointer coming in
  QEnterEvent enter(m_place, m_place, m_globalPlace);
  QMouseEvent move(QEvent::MouseMove, m_place, m_globalPlace, Qt::NoButton, Qt::NoButton, QGuiApplication::keyboardModifiers());
  m_sending = true;
  QCoreApplication::sendEvent(m_window, &enter);
  QCoreApplication::sendEvent(m_window, &move);
  m_sending = false;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
bool Scrolling::eventFilter(QObject* watched, QEvent* event)
{
  if (!m_sending)
  {
    switch (event->type())
    {
      case QEvent::Wheel:
        m_place = static_cast<QWheelEvent*>(event)->position();
        m_globalPlace = static_cast<QWheelEvent*>(event)->globalPosition();
        m_sent.start();
        if (handleWheel(static_cast<QWheelEvent*>(event)))
          return true;
        break;
      case QEvent::MouseMove:
        m_place = static_cast<QMouseEvent*>(event)->position();
        m_globalPlace = static_cast<QMouseEvent*>(event)->globalPosition();
        if (m_resting && isOnPage())
          return true;
        wake();
        break;
      case QEvent::UpdateRequest:
        if (m_like && isPictureInStock())
        {
          m_wantsPicture = true;
          m_noPicture.start();
          return true;
        }
        break;
      case QEvent::Leave:
      case QEvent::Enter:
        // The pointer really left the window, or came back
        m_resting = false;
        m_wake.stop();
        break;
      case QEvent::MouseButtonPress:
        wake();
        [[fallthrough]];
      case QEvent::TouchBegin:
      case QEvent::KeyPress:
        stopGliding();
        break;
      case QEvent::Hide:
        letGo(false);
        stopGliding();
        break;
      default:
        break;
    }
  }
  return QObject::eventFilter(watched, event);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
bool Scrolling::handleWheel(QWheelEvent* event)
{
  // The page counts the steps itself for the volume of a film, and for zooming
  const bool counted = (event->modifiers() & Qt::ControlModifier) || PlayerComponent::Get().showsVideo();

  switch (event->phase())
  {
    case Qt::ScrollBegin:
      stopGliding();
      letGo(true);
      watchForFingers();
      m_momentum.begin();
      m_path.begin();
      return false;

    case Qt::ScrollUpdate:
      m_momentum.add(m_clock.elapsed(), event->angleDelta());
      if (counted)
      {
        letGo(true);
        return false;
      }
      m_path.add(event->timestamp(), now(), event->angleDelta());
      m_like.reset(static_cast<QWheelEvent*>(event->clone()));
      if (!m_touching)
      {
        m_touching = true;
        start(0);
      }
      return true;

    case Qt::ScrollEnd:
    {
      const bool glides = !counted && m_momentum.release(m_clock.elapsed());
      const double end = m_touching ? m_path.end() : 0;
      if (glides && m_touching)
        m_momentum.addRest(m_path.finish());
      letGo(!glides);
      if (!glides)
        return false;
      glide(*event, true, end);
      return true;
    }

    default:
      break;
  }

  // The stick between the keys of a ThinkPad moves the page directly, like a touchpad
  if (counted || event->source() != Qt::MouseEventNotSynthesized)
  {
    stopGliding();
    return false;
  }
  if (m_finger)
    stopGliding();
  m_momentum.push(QPointF(event->angleDelta()) * WHEEL);
  glide(*event, false);
  return true;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void Scrolling::send(const QWheelEvent& like, const QPoint& steps, Qt::ScrollPhase phase)
{
  QWheelEvent event(like.position(), like.globalPosition(), QPoint(), steps, like.buttons(), like.modifiers(),
                    phase, like.inverted(), like.source(), like.pointingDevice());
  event.setTimestamp(like.timestamp());
  m_sent.start();
  m_sending = true;
  QCoreApplication::sendEvent(m_window, &event);
  m_sending = false;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void Scrolling::glide(const QWheelEvent& like, bool finger, double from)
{
  const bool moving = !!m_like;
  m_like.reset(static_cast<QWheelEvent*>(like.clone()));
  m_finger = finger;
  if (moving)
    return;
  if (from > 0)
  {
    // The finger moved the page until now, so the next picture has its movement already
    m_from = from;
    planNext(now());
  }
  else    // The page would have had the first part when the picture began that is on its way
    start(now() - m_length / 2);
}

// Sends the rest of the way of the fingers, and leaves the page to whatever comes next
void Scrolling::letGo(bool rest)
{
  if (!m_touching)
    return;
  m_touching = false;
  m_next.stop();
  const auto like = std::move(m_like);
  const QPointF missing = m_path.finish();
  // If it was a little too far, it stays there
  const QPointF way(m_momentum.lastWay());
  const QPoint steps(missing.x() * way.x() > 0 ? std::lround(missing.x()) : 0, missing.y() * way.y() > 0 ? std::lround(missing.y()) : 0);
  if (rest && !steps.isNull())
    send(*like, steps, Qt::ScrollUpdate);
}

///////////////////////////////////////////////////////////////////////////////////////////////////
// The first movement goes out at once: the page has to find out first what it is about to scroll.
// The next one is for the picture after that.
void Scrolling::start(double from)
{
  m_from = from;
  movePage();
}

void Scrolling::planNext(double time)
{
  double next = pictureAfter(time + m_lead + 0.5);
  if (next < m_picture + m_length / 2)
    next += m_length;
  m_next.start(std::max(0, int(next - m_lead - time)));
}

double Scrolling::pictureAfter(double time) const
{
  return m_phase + (std::floor((time - m_phase) / m_length) + 1) * m_length;
}

// Moves the beat to the one of the window. When a picture is shown is never known exactly, so a little
// at a time, or the steps would not be even. After a break, at once.
void Scrolling::keepPace()
{
  if (!m_follows)
    return;
  const double beat = m_swapped + AFTER + m_lead;
  const double off = std::remainder(beat - m_phase, m_length);
  const bool fresh = now() - m_picture > 4 * m_length;
  m_phase += fresh ? off : off * 0.1;
}

void Scrolling::movePage()
{
  if (!m_like)
    return;
  const double time = now();
  keepPace();
  // The next picture that this can still reach. After a break, it is a later one.
  double picture = pictureAfter(time + std::min(1.5, m_lead / 2));
  if (picture < m_picture + m_length / 2)
    picture += m_length;
  m_picture = picture;
  planNext(time);

  if (m_touching)
  {
    const QPoint way = m_path.advance(picture);
    if (!way.isNull())
      send(*m_like, way, Qt::ScrollUpdate);
    return;
  }
  QPoint steps = m_momentum.advance(std::max(0.0, picture - m_from) / 1000.0);
  m_from = picture;
  const bool over = m_momentum.isOver();
  if (over)
    steps += m_momentum.finish();
  if (!steps.isNull())
    send(*m_like, steps, m_finger ? Qt::ScrollUpdate : Qt::NoScrollPhase);
  if (over)
    stopGliding();
}

void Scrolling::stopGliding()
{
  if (!m_like || m_touching)
    return;
  m_next.stop();
  const auto like = std::move(m_like);
  if (m_finger)
    send(*like, QPoint(), Qt::ScrollEnd);
  m_finger = false;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
// Fingers that are laid on the touchpad stop the page. Qt does not pass that on.
#ifdef PROTEUS_FRAME
void Scrolling::watchForFingers()
{
  auto* app = qGuiApp->nativeInterface<QNativeInterface::QWaylandApplication>();
  if (!app || !app->display() || !app->pointer() || app->pointer() == m_pointer)
    return;
  m_pointer = app->pointer();

  static const zwp_pointer_gesture_hold_v1_listener hold = {
    [](void* data, zwp_pointer_gesture_hold_v1*, uint32_t, uint32_t, wl_surface*, uint32_t)
    { static_cast<Scrolling*>(data)->stopGliding(); },
    [](void*, zwp_pointer_gesture_hold_v1*, uint32_t, uint32_t, int32_t) {}
  };
  static const wl_registry_listener found = {
    [](void* data, wl_registry* registry, uint32_t name, const char* interface, uint32_t version)
    {
      if (qstrcmp(interface, zwp_pointer_gestures_v1_interface.name) != 0 || version < 3)
        return;
      auto* self = static_cast<Scrolling*>(data);
      // The touchpad may be gone by now
      auto* app = qGuiApp->nativeInterface<QNativeInterface::QWaylandApplication>();
      if (!app || app->pointer() != self->m_pointer)
        return;
      auto* gestures = static_cast<zwp_pointer_gestures_v1*>(
        wl_registry_bind(registry, name, &zwp_pointer_gestures_v1_interface, 3));
      auto* gesture = zwp_pointer_gestures_v1_get_hold_gesture(gestures, static_cast<wl_pointer*>(self->m_pointer));
      zwp_pointer_gesture_hold_v1_add_listener(gesture, &hold, self);
    },
    [](void*, wl_registry*, uint32_t) {}
  };
  wl_registry_add_listener(wl_display_get_registry(app->display()), &found, this);
}
#else
void Scrolling::watchForFingers() {}
#endif
