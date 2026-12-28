#ifndef SOUNDWAKER_H
#define SOUNDWAKER_H

#include <QObject>
#include <QString>
#include <QTimer>

#include <functional>

// Linux puts a sound output to sleep after five seconds of silence. Bluetooth headphones then need
// up to a second to wake up, and the picture of a film would start without its sound. This keeps
// the output awake with a silent stream: from shortly before a film until it plays, and while it
// is paused.
class SoundWaker : public QObject
{
  Q_OBJECT

public:
  explicit SoundWaker(QObject* parent = nullptr);
  ~SoundWaker() override;

  // As in the settings of mpv: "auto", or "pulse/" and the name of an output
  void setDevice(const QString& device);
  // Wakes the output up and keeps it awake for that long
  void wake(int milliseconds);
  void sleep();
  void sleepAfter(int milliseconds);
  // Calls back as soon as sound can be heard, or after the longest time to wait
  void whenAwake(int longest, const std::function<void()>& then);
  void forget() { m_then = nullptr; m_longest.stop(); }
  bool isAwake() const { return m_awake; }

private:
  void noteAwake();
  void close();

  struct Stream;
  Stream* m_stream = nullptr;
  QString m_output;
  bool m_usable = true;
  bool m_awake = false;
  QTimer m_end;
  QTimer m_longest;
  std::function<void()> m_then;
};

#endif
