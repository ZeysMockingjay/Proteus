#ifndef SCROLLING_H
#define SCROLLING_H

#include <QAbstractAnimation>
#include <QElapsedTimer>
#include <QList>
#include <QPointF>
#include <QQuickWindow>
#include <QWheelEvent>
#include <memory>

// How the page moves on by itself: after a finger, and with each step of a wheel. It slows down
// by the same part in every moment.
class Momentum
{
public:
  void begin();
  void add(qint64 time, const QPointF& delta);
  // Was the finger still moving fast enough when it left the touchpad?
  bool release(qint64 time);
  // One step of a wheel. What is left of the last one is added, unless it went the other way.
  void push(const QPointF& way);
  // The way since the last call, in whole steps
  QPoint advance(double seconds);
  bool isOver() const;
  // The rest of the way
  QPoint finish();
  QPointF speed() const { return m_speed; }

private:
  struct Sample { qint64 time; QPointF delta; };
  QList<Sample> m_samples;
  QPointF m_speed;       // Steps a second
  double m_time = 0;     // Seconds until it falls to a third
  QPointF m_remainder;
};

// Makes the web page react to the wheel and the touchpad like other programs do.
//
// With Qt WebEngine alone, the page jumps with each step of a wheel, and stops dead when the
// fingers leave the touchpad. Here, a wheel moves the page smoothly, and a touchpad keeps its
// direct movement and gets a momentum. The browser could smooth the wheel by itself, but only
// together with the touchpad, and then the page lags behind the fingers.
class Scrolling : public QAbstractAnimation
{
  Q_OBJECT

public:
  explicit Scrolling(QQuickWindow* window);
  int duration() const override { return -1; }

protected:
  bool eventFilter(QObject* watched, QEvent* event) override;
  // Once for every picture that the window draws
  void updateCurrentTime(int time) override;

private:
  bool handleWheel(QWheelEvent* event);
  void send(const QWheelEvent& like, const QPoint& steps, Qt::ScrollPhase phase);
  void glide(const QWheelEvent& like, bool finger);
  void stopGliding();
  void watchForFingers();
  void* m_pointer = nullptr;            // The one that is watched

  QQuickWindow* m_window;
  QElapsedTimer m_clock;
  Momentum m_momentum;
  std::unique_ptr<QWheelEvent> m_like;  // While the page moves by itself. For a finger, this is the end that is held back.
  bool m_finger = false;
  int m_lastTime = 0;
  bool m_sending = false;
};

#endif // SCROLLING_H
