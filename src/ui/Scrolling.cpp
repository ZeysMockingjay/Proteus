#include "Scrolling.h"

#include <QCoreApplication>
#include <QGuiApplication>
#include <cmath>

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
Scrolling::Scrolling(QQuickWindow* window) : QAbstractAnimation(window), m_window(window)
{
  m_clock.start();
}

///////////////////////////////////////////////////////////////////////////////////////////////////
bool Scrolling::eventFilter(QObject* watched, QEvent* event)
{
  if (!m_sending)
  {
    switch (event->type())
    {
      case QEvent::Wheel:
        if (handleWheel(static_cast<QWheelEvent*>(event)))
          return true;
        break;
      case QEvent::MouseButtonPress:
      case QEvent::TouchBegin:
      case QEvent::KeyPress:
      case QEvent::Hide:
        stopGliding();
        break;
      default:
        break;
    }
  }
  return QAbstractAnimation::eventFilter(watched, event);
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
      watchForFingers();
      m_momentum.begin();
      return false;

    case Qt::ScrollUpdate:
      m_momentum.add(m_clock.elapsed(), event->angleDelta());
      return false;

    case Qt::ScrollEnd:
      if (counted || !m_momentum.release(m_clock.elapsed()))
        return false;
      glide(*event, true);
      return true;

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
  m_sending = true;
  QCoreApplication::sendEvent(m_window, &event);
  m_sending = false;
}

///////////////////////////////////////////////////////////////////////////////////////////////////
void Scrolling::glide(const QWheelEvent& like, bool finger)
{
  const bool moving = !!m_like;
  m_like.reset(static_cast<QWheelEvent*>(like.clone()));
  m_finger = finger;
  if (moving)
    return;
  m_lastTime = 0;
  start();
  // The first part at once, not only with the next picture
  if (!finger)
    send(*m_like, m_momentum.advance(1 / 60.0), Qt::NoScrollPhase);
}

void Scrolling::updateCurrentTime(int time)
{
  if (!m_like || time <= m_lastTime)
    return;
  QPoint steps = m_momentum.advance((time - m_lastTime) / 1000.0);
  m_lastTime = time;
  const bool over = m_momentum.isOver();
  if (over)
    steps += m_momentum.finish();
  if (!steps.isNull())
    send(*m_like, steps, m_finger ? Qt::ScrollUpdate : Qt::NoScrollPhase);
  // Not from inside of the animation itself
  if (over)
    QMetaObject::invokeMethod(this, [this] { if (m_momentum.isOver()) stopGliding(); }, Qt::QueuedConnection);
}

void Scrolling::stopGliding()
{
  if (!m_like)
    return;
  stop();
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
