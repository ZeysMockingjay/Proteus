#ifndef SCROLLING_H
#define SCROLLING_H

#include <QElapsedTimer>
#include <QList>
#include <QObject>
#include <QPointF>
#include <QPointer>
#include <QQuickItem>
#include <QQuickWindow>
#include <QTimer>
#include <atomic>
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
  // Something that is still missing, or that was already too much
  void addRest(const QPointF& way) { m_remainder += way; }
  QPointF speed() const { return m_speed; }
  QPointF lastWay() const { return m_samples.isEmpty() ? QPointF() : m_samples.last().delta; }

private:
  struct Sample { qint64 time; QPointF delta; };
  QList<Sample> m_samples;
  QPointF m_speed;       // Steps a second
  double m_time = 0;     // Seconds until it falls to a third
  QPointF m_remainder;
};

// Where the finger is when a picture begins. A touchpad reports about 100 times a second and the
// screen shows 60 pictures, so without this, a page moves by one report, then by two, then by one.
// All times are milliseconds.
class Finger
{
public:
  void begin();
  // The time of the report, the time when it arrived, and the way since the last one
  void add(double time, double arrived, const QPointF& delta);
  // The way since the last picture until the given time, in whole steps. That time may be a little
  // ahead: the movement goes on for a moment then.
  QPoint advance(double time);
  // The way that is still missing, or that was too much
  QPointF finish();
  // The time that the last report stands for
  double end() const;

private:
  struct Report { double time; QPointF place; };
  QList<Report> m_reports;
  QPointF m_place;         // Sum of all reports
  QPointF m_sent;
  double m_offset = 0;     // Between the clock of the reports and ours
};

// Makes the web page react to the wheel and the touchpad like other programs do.
//
// With Qt WebEngine alone, the page jumps with each step of a wheel, and stops dead when the
// fingers leave the touchpad. Here, a wheel moves the page smoothly, and a touchpad keeps its
// direct movement and gets a momentum. The browser could smooth the wheel by itself, but only
// together with the touchpad, and then the page lags behind the fingers.
//
// The browser begins a new picture at every full multiple of 16.666 ms. Each movement is sent just
// before that, for exactly that moment. So it does not have to wait, and all steps are even.
//
// On faster screens, the browser works without that clock (see main.cpp), and takes over whatever is
// there whenever the window wants a picture. Then the window is the clock: each of its pictures gets
// one movement, sent right after the last one went to the screen.
class Scrolling : public QObject
{
  Q_OBJECT

public:
  explicit Scrolling(QQuickWindow* window);
  // The web page, which has a "scrollPosition"
  void setPage(QQuickItem* page);
  // The window is the clock, not the browser
  void followWindow();

protected:
  bool eventFilter(QObject* watched, QEvent* event) override;

private slots:
  void pageMoved();
  void measureScreen();

private:
  // Once for every picture that the browser draws
  void movePage();
  void start(double from);
  void planNext(double now);
  // When the first picture after that time begins
  double pictureAfter(double time) const;
  void keepPace();
  bool m_follows = false;
  double m_length;                      // Milliseconds from one picture to the next
  double m_lead;                        // A movement is sent that long before its picture
  double m_phase = 0;                   // One of the moments when a picture begins
  std::atomic<double> m_taken {0};      // When the window took over the last picture of the page. Set by the drawing thread.
  // The window prepares a picture and then waits until the screen can take it. If it is asked for
  // one more meanwhile, it always has one in stock from then on, and the page follows the finger
  // 16 ms later. So while the page moves, it only prepares the next one when the last one is gone.
  bool isPictureInStock() const;
  std::atomic<double> m_prepared {0};   // Since when a picture is waiting, or 0. Set by the drawing thread.
  bool m_wantsPicture = false;
  QTimer m_noPicture;
  bool handleWheel(QWheelEvent* event);
  void send(const QWheelEvent& like, const QPoint& steps, Qt::ScrollPhase phase);
  void glide(const QWheelEvent& like, bool finger, double from = 0);
  void stopGliding();
  void letGo(bool rest);
  // While the page moves, the pointer is not on it. Otherwise, everything that passes under the
  // pointer lights up, and posters get their buttons and lose them again with each picture.
  void rest();
  void wake();
  bool isOnPage() const;
  QPointer<QQuickItem> m_page;
  QElapsedTimer m_sent;                 // Since the last movement that went to the page
  QTimer m_wake;
  bool m_resting = false;
  QPointF m_place, m_globalPlace;       // Of the pointer
  void watchForFingers();
  void* m_pointer = nullptr;            // The one that is watched

  QQuickWindow* m_window;
  QElapsedTimer m_clock;
  Momentum m_momentum;
  Finger m_path;
  bool m_touching = false;              // Fingers move the page at the moment
  std::unique_ptr<QWheelEvent> m_like;  // While the page moves by itself. For a finger, this is the end that is held back.
  bool m_finger = false;
  QTimer m_next;
  double m_picture = 0;                 // When the picture begins that the last movement was for
  double m_from = 0;                    // The page has moved by itself until then
  bool m_sending = false;
};

#endif // SCROLLING_H
